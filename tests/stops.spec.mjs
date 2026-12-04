import { randomUUID } from "node:crypto";
import { expect, test as base } from "@playwright/test";
import { encode } from "next-auth/jwt";
import pg from "pg";

const sessionCookie = "authjs.session-token";

const test = base.extend({
  database: [
    async ({}, runTest) => {
      const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
      try {
        await runTest(pool);
      } finally {
        await pool.end();
      }
    },
    { scope: "worker" },
  ],
  driver: async ({ database }, runTest) => {
    const slug = randomUUID();
    const email = `${slug}@example.test`;
    const { rows: [user] } = await database.query(
      "INSERT INTO users (display_name, email) VALUES ($1, $2) RETURNING id",
      ["Testovací vodič", email],
    );
    const { rows: [driver] } = await database.query(
      "INSERT INTO drivers (owner_user_id, display_name, slug, start_date) VALUES ($1, $2, $3, $4) RETURNING id",
      [user.id, "Testovací vodič", slug, "2018-01-01"],
    );
    const token = await encode({
      secret: process.env.AUTH_SECRET,
      salt: sessionCookie,
      token: { id: user.id, sub: String(user.id), email, picture: "https://lh3.googleusercontent.com/test-avatar" },
    });
    await runTest({ id: driver.id, userId: user.id, token });
  },
});

async function createStop(database, driver) {
  const { rows: [stop] } = await database.query(
    `INSERT INTO stops (driver_id, user_id, lat, lng, label, note, occurred_at)
     VALUES ($1, $2, 48.15, 17.11, 'Pôvodný pin', 'Súkromná poznámka', '2026-07-01 10:00')
     RETURNING id`,
    [driver.id, driver.userId],
  );
  return stop.id;
}

test.beforeEach(async ({ baseURL, context, driver }) => {
  await context.addCookies([{ name: sessionCookie, value: driver.token, url: baseURL }]);
  await context.route("https://**/*", (route) => route.abort());
});

test.describe("Formulár bez JavaScriptu", () => {
  test.use({ javaScriptEnabled: false });

  test("pridanie a úprava nemôžu odoslať údaje v URL", async ({ baseURL, database, driver, page }) => {
    const id = await createStop(database, driver);

    for (const [path, name] of [
      ["/pridat", "Pridať stopku"],
      [`/zastavenia/${id}/upravit`, "Uložiť zmeny"],
    ]) {
      await page.goto(path);
      const submit = page.getByRole("button", { name });
      await expect(page.locator("form").filter({ has: submit })).toHaveAttribute("method", "post");
      await expect(page.getByLabel("Popis zastavenia")).toBeDisabled();
      await expect(submit).toBeDisabled();
      await page.mouse.click(...await centerOf(submit));
      await expect(page).toHaveURL(baseURL + path);
    }
  });
});

async function centerOf(locator) {
  await locator.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height / 2];
}

test("vodič pridá, upraví a zmaže vlastný pin", async ({ database, driver, page }) => {
  await page.clock.setFixedTime(new Date("2026-07-01T10:00:00Z"));
  await page.goto("/");
  await page.getByRole("link", { name: "Pridať prvé zastavenie" }).click();
  await page.locator("form .leaflet-container").tap({ position: { x: 120, y: 120 } });
  await page.getByLabel("Popis zastavenia").fill("Nový testovací pin");
  await page.getByLabel("Poznámka").fill("Poznámka z formulára");
  await page.getByRole("button", { name: "Pridať stopku" }).click();
  await expect(page).toHaveURL("/");

  await page.locator(".leaflet-overlay-pane path").first().click();
  await expect(page.getByText("Poznámka z formulára")).toBeVisible();
  await expect(page.getByText("1. 7. 2026 12:00")).toBeVisible();
  await page.getByRole("link", { name: "Upraviť zastavenie" }).click();
  await expect(page.locator("form .leaflet-container")).toBeVisible();
  await page.getByLabel("Popis zastavenia").fill("Presunutý testovací pin");
  await page.getByLabel("Dátum a čas").fill("2026-07-01T13:15");
  await page.getByText("Zadať súradnice ručne").click();
  await page.getByLabel("Zemepisná šírka").fill("48.5");
  await page.getByRole("button", { name: "Uložiť zmeny" }).click();
  await expect(page).toHaveURL("/");

  const { rows } = await database.query(
    "SELECT label, lat, note FROM stops WHERE user_id = $1",
    [driver.userId],
  );
  expect(rows).toEqual([{ label: "Presunutý testovací pin", lat: 48.5, note: "Poznámka z formulára" }]);

  await page.locator(".leaflet-overlay-pane path").first().click();
  await expect(page.getByText("Presunutý testovací pin")).toBeVisible();
  await expect(page.getByText("1. 7. 2026 13:15")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Zmazať zastavenie" }).click();
  await expect(page.getByRole("link", { name: "Pridať prvé zastavenie" })).toBeVisible();
});

test("iný prihlásený vodič nemôže upraviť ani zmazať cudzí pin", async ({ database, driver, page }) => {
  const { rows: [owner] } = await database.query(
    "INSERT INTO users (display_name, email) VALUES ($1, $2) RETURNING id",
    ["Druhý vodič", `${randomUUID()}@example.test`],
  );
  const { rows: [ownerDriver] } = await database.query(
    "INSERT INTO drivers (owner_user_id, display_name, slug) VALUES ($1, $2, $3) RETURNING id",
    [owner.id, "Druhý vodič", randomUUID()],
  );
  const id = await createStop(database, { id: ownerDriver.id, userId: owner.id });
  const api = `/api/stops/${id}`;

  const sessionResponse = await page.request.get("/api/auth/session");
  expect(sessionResponse.ok()).toBe(true);
  const session = await sessionResponse.json();
  expect(Number(session.user.id)).toBe(driver.userId);
  expect((await page.request.patch(api, { data: { label: "Iný popis", lat: 48, lng: 17 } })).status()).toBe(404);
  expect((await page.request.delete(api)).status()).toBe(404);

  const { rows } = await database.query("SELECT label FROM stops WHERE id = $1", [id]);
  expect(rows).toEqual([{ label: "Pôvodný pin" }]);
});

test("nový vodič môže nastaviť profil aj s fotkou z Google", async ({ database, driver, page }) => {
  await database.query("DELETE FROM drivers WHERE id = $1", [driver.id]);
  await page.route(/\/_next\/image\?/, (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56"/>',
    }),
  );

  await page.goto("/");
  await page.getByRole("link", { name: "Nastaviť profil" }).click();
  await expect(page.getByRole("img", { name: "Profilová fotka" })).toBeVisible();
  await page.locator('[name="displayName"]').fill("Nový profil");
  await page.locator('[name="startDate"]').fill("2018-01-01");
  await page.getByRole("button", { name: "Uložiť nastavenia" }).click();
  await expect(page.locator('[name="displayName"]')).toHaveValue("Nový profil");
  await expect.poll(async () => {
    const { rows } = await database.query("SELECT display_name FROM drivers WHERE owner_user_id = $1", [driver.userId]);
    return rows;
  }).toEqual([{ display_name: "Nový profil" }]);
});

test("Rádio zobrazuje vlastné hlášky a hlášky vzájomne sledovaných kamošov", async ({ database, driver, page }) => {
  const { rows: [friend, oneWay, stranger] } = await database.query(
    `INSERT INTO users (display_name, email) VALUES
       ('Kamoš', $1), ('Jednosmerný', $2), ('Cudzí', $3)
     RETURNING id`,
    Array.from({ length: 3 }, () => `${randomUUID()}@example.test`),
  );
  await database.query(
    "INSERT INTO follows (follower_id, following_id) VALUES ($1, $2), ($2, $1), ($1, $3)",
    [driver.userId, friend.id, oneWay.id],
  );
  await database.query(
    "INSERT INTO quotes (user_id, text) VALUES ($1, 'Hláška kamoša'), ($2, 'Jednosmerná hláška'), ($3, 'Cudzia hláška')",
    [friend.id, oneWay.id, stranger.id],
  );
  const posted = await page.request.post("/api/quotes", { data: { text: "Moja hláška" } });
  expect(posted.ok()).toBe(true);
  const response = await page.request.get("/api/quotes");
  expect(response.ok()).toBe(true);
  const { quotes } = await response.json();
  expect(quotes.map(({ text }) => text).sort()).toEqual(["Hláška kamoša", "Moja hláška"]);

  await page.goto("/");
  await expect(page.getByText("Hláška kamoša")).toBeVisible();
  await expect(page.getByText("Moja hláška")).toBeVisible();
  await expect(page.getByText("Cudzia hláška")).toHaveCount(0);

  await page.context().clearCookies();
  expect((await page.request.get("/api/quotes")).status()).toBe(401);
});
