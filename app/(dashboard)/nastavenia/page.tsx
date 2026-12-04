"use server";

import { randomUUID } from "node:crypto";
import { pool } from "@/lib/db";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

const driverByUser = `
  SELECT id, display_name, color, start_date::text AS start_date
  FROM drivers
  WHERE owner_user_id = $1 OR (owner_user_id IS NULL AND user_id = $1)
  ORDER BY (owner_user_id IS NULL), id
  LIMIT 1
`;

export async function updateSettings(formData: FormData) {
  const session = await auth();
  const userId = Number(session?.user?.id);
  if (!session?.user?.id || !Number.isSafeInteger(userId) || userId <= 0) {
    return redirect("/");
  }

  const displayName = formData.get("displayName")?.toString().trim() || "";
  const color = formData.get("color")?.toString() || "#3b82f6";
  const startDate = formData.get("startDate")?.toString() || "";

  if (!displayName) {
    throw new Error("Meno vodiča je povinné");
  }
  if (!startDate) {
    throw new Error("Dátum získania vodičského preukazu je povinný");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [userId]);
    const { rows: [driver] } = await client.query(driverByUser, [userId]);

    if (driver) {
      await client.query(
        `UPDATE drivers
         SET owner_user_id = $1, display_name = $2, color = $3, start_date = $4
         WHERE id = $5`,
        [userId, displayName, color, startDate, driver.id],
      );
    } else {
      await client.query(
        `INSERT INTO drivers (owner_user_id, display_name, color, start_date, slug)
         VALUES ($1, $2, $3, $4, $5)`,
        [userId, displayName, color, startDate, randomUUID()],
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }

  return redirect("/nastavenia");
}

export default async function SettingsPage() {
  const session = await auth();

  const userId = Number(session?.user?.id);
  if (!session?.user?.id || !Number.isSafeInteger(userId) || userId <= 0) {
    return (
      <main className="min-h-full w-full bg-[#0b0f19] text-slate-100 font-sans py-16 px-3 sm:px-6">
        <div className="w-full rounded-3xl border border-slate-800 bg-slate-950/90 p-8 shadow-xl shadow-slate-950/40 text-center">
          <h1 className="text-3xl font-semibold mb-4">Prihláste sa</h1>
          <p className="text-slate-400 mb-6">
            Na úpravu nastavení profilu sa musíte prihlásiť.
          </p>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white transition duration-200 hover:bg-blue-500"
          >
            Návrat na hlavnú mapu
          </Link>
        </div>
      </main>
    );
  }

  const { rows: [driver] } = await pool.query(driverByUser, [userId]);
  const profileImage = session.user?.image;

  return (
    <main className="min-h-full w-full bg-[#0b0f19] text-slate-100 font-sans py-6 sm:py-10 px-3 sm:px-6">
      <div className="w-full space-y-6 md:space-y-8">
        <div className="rounded-[32px] border border-slate-800 bg-slate-950/95 p-4 sm:p-6 md:p-8 shadow-xl shadow-slate-950/40">
          <p className="text-sm uppercase tracking-[0.2em] text-slate-500 mb-3">
            Nastavenia profilu
          </p>
          <h1 className="text-4xl font-semibold text-slate-100">
            Informácie o vodičovi
          </h1>
          <p className="mt-3 text-slate-400 max-w-3xl">
            Uprav svoje údaje, farbu markera a ďalšie nastavenia. Tento panel je
            navrhnutý tak, aby využil celú šírku obsahu vľavo od fixného bočného
            panela.
          </p>
        </div>

        <div className="rounded-[32px] border border-slate-800 bg-slate-950/95 p-4 sm:p-6 md:p-8 shadow-xl shadow-slate-950/40">
          <div className="mb-8 flex flex-col gap-3 md:gap-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-3 sm:p-4 md:p-6">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xl font-semibold text-slate-100">
                  {session.user?.name}
                </p>
                <p className="text-sm text-slate-400">{session.user?.email}</p>
              </div>
              {profileImage?.startsWith("https://lh3.googleusercontent.com/") && (
                <Image
                  src={profileImage}
                  alt="Profilová fotka"
                  width={56}
                  height={56}
                  className="rounded-2xl"
                />
              )}
            </div>
            {driver?.start_date ? (
              <p className="text-sm text-slate-400">
                Dátum vodičského preukazu:{" "}
                {new Date(driver.start_date).toLocaleDateString("sk-SK")}
              </p>
            ) : (
              <p className="text-sm text-slate-400">
                Dátum vodičského preukazu nie je nastavený.
              </p>
            )}
          </div>

          <form action={updateSettings} className="grid gap-4 md:gap-6">
            <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
              <div>
                <label className="block text-sm font-medium mb-2 text-slate-400">
                  Meno vodiča
                </label>
                <input
                  name="displayName"
                  type="text"
                  required
                  defaultValue={driver?.display_name || ""}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-2 text-slate-400">
                  Dátum získania vodičského preukazu
                </label>
                <input
                  name="startDate"
                  type="date"
                  required
                  defaultValue={driver?.start_date ?? ""}
                  className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 text-slate-400">
                Farba markera
              </label>
              <input
                name="color"
                type="color"
                defaultValue={driver?.color || "#3b82f6"}
                className="h-12 w-24 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-white outline-none transition"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-blue-600 px-6 py-3 text-base font-bold text-white shadow-lg shadow-blue-500/20 transition duration-200 hover:bg-blue-500"
            >
              Uložiť nastavenia
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
