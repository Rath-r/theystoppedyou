import { pool } from "@/lib/db";

export function isStopId(id: string) {
  return /^[1-9]\d{0,9}$/.test(id) && Number(id) <= 2_147_483_647;
}

export function isLocalStopDateTime(value: unknown): value is string {
  const localFormat = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
  if (typeof value !== "string" || !localFormat.test(value)) return false;

  const parsed = new Date(`${value}Z`);
  return Number.isFinite(parsed.getTime()) &&
    parsed.getUTCFullYear() >= 1 &&
    parsed.toISOString().slice(0, 16) === value.slice(0, 16);
}

export function calculateDaysDriving(startDate: string | null) {
  const start = startDate ? new Date(startDate).getTime() : NaN;
  if (!Number.isFinite(start)) return 1;

  const dayInMilliseconds = 24 * 60 * 60 * 1000;
  return Math.max(1, Math.ceil((Date.now() - start) / dayInMilliseconds));
}

export type Driver = {
  id: number;
  owner_user_id: number | null;
  display_name: string;
  slug: string;
  start_date: string | null;
};

export type Stop = {
  id: number;
  user_id: number | null;
  driver_id: number;
  occurred_at: string | null;
  occurredAtLabel?: string | null;
  lat: number;
  lng: number;
  label: string;
  note: string | null;
  driverName?: string | null;
  driverColor?: string | null;
};

export async function getDrivers(): Promise<Driver[]> {
  const result = await pool.query(`
    SELECT id, owner_user_id, display_name, slug, start_date
    FROM drivers
    ORDER BY id
  `);

  return result.rows;
}

export async function getDriversForUser(userId: number): Promise<Driver[]> {
  const result = await pool.query(
    `SELECT id, owner_user_id, display_name, slug, start_date
     FROM drivers
     WHERE owner_user_id = $1
     ORDER BY id`,
    [userId],
  );

  return result.rows;
}

export async function fetchStops(userId?: number): Promise<Stop[]> {
  if (!userId) return [];

  const sql = `
    SELECT
      s.id, s.user_id, s.driver_id, s.lat, s.lng, s.label, s.note, s.created_at,
      to_char(s.occurred_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS') AS occurred_at,
      to_char(s.occurred_at, 'FMDD. FMMM. YYYY HH24:MI') AS "occurredAtLabel",
      d.color AS "driverColor",
      d.display_name AS "driverName"
    FROM stops s
    JOIN drivers d ON s.driver_id = d.id
    WHERE s.user_id = $1
    OR s.user_id IN (
      SELECT following_id FROM follows WHERE follower_id = $1
    )
    ORDER BY s.occurred_at DESC
  `;

  const result = await pool.query(sql, [userId]);

  const stops: Stop[] = result.rows.map((row) => ({
    ...row,
    driverColor: row.driverColor || "#3b82f6",
    driverName: row.driverName || "Unknown driver",
  }));

  return stops;
}

// optional backward compatibility
export async function getStops(userId?: number): Promise<Stop[]> {
  return fetchStops(userId);
}
