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
      token: { id: user.id, sub: String(user.id), email },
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
  await page.goto("/");
  await page.getByRole("link", { name: "Pridať prvé zastavenie" }).click();
  await page.locator("form .leaflet-container").tap({ position: { x: 120, y: 120 } });
  await page.getByLabel("Popis zastavenia").fill("Nový testovací pin");
  await page.getByLabel("Poznámka").fill("Poznámka z formulára");
  await page.getByRole("button", { name: "Pridať stopku" }).click();
  await expect(page).toHaveURL("/");

  await page.locator(".leaflet-overlay-pane path").first().click();
  await expect(page.getByText("Poznámka z formulára")).toBeVisible();
  await page.getByRole("link", { name: "Upraviť zastavenie" }).click();
  await expect(page.locator("form .leaflet-container")).toBeVisible();
  await page.getByLabel("Popis zastavenia").fill("Presunutý testovací pin");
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
