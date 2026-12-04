import { pool } from "@/lib/db";
import { NextResponse } from "next/server";
import { auth } from "@/src/auth";
import { isLocalStopDateTime } from "@/lib/data";

type StopInsertRequest = {
  driverSlug: string;
  lat: number;
  lng: number;
  label: string;
  occurredAt?: string;
  note?: string;
};

export async function POST(req: Request) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Na uloženie zastavenia sa prihlás." }, { status: 401 });
    }

    const body: StopInsertRequest = await req.json();
    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json({ error: "Na uloženie zastavenia sa prihlás." }, { status: 401 });
    }

    // Validate required fields
    const { driverSlug, lat, lng, label } = body;
    if (!driverSlug || lat === undefined || lng === undefined || !label) {
      return NextResponse.json({ error: "Missing required fields: driverSlug, lat, lng, label" }, { status: 400 });
    }
    if (body.occurredAt != null && !isLocalStopDateTime(body.occurredAt)) {
      return NextResponse.json({ error: "Zadaj platný dátum a čas." }, { status: 400 });
    }

    const driverResult = await pool.query("SELECT id FROM drivers WHERE slug = $1 AND owner_user_id = $2", [driverSlug, userId]);

    if (driverResult.rows.length === 0) {
      return NextResponse.json({ error: "Profil vodiča sa nenašiel." }, { status: 404 });
    }

    const driverId = driverResult.rows[0].id;

    // Insert stop for authorized user
    const insertResult = await pool.query(
      `INSERT INTO stops (driver_id, lat, lng, label, occurred_at, note, user_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [driverId, lat, lng, label, body.occurredAt || null, body.note || null, userId],
    );

    const insertedStop = insertResult.rows[0];

    return NextResponse.json({
      success: true,
      stop: {
        id: insertedStop.id,
        driverId: driverSlug,
        occurredAt: insertedStop.occurred_at,
        lat: insertedStop.lat,
        lng: insertedStop.lng,
        label: insertedStop.label,
        note: insertedStop.note,
        createdAt: insertedStop.created_at,
      },
    });
  } catch (error) {
    console.error("Error inserting stop:", error);
    return NextResponse.json({ error: "Zastavenie sa nepodarilo uložiť. Skús to znova." }, { status: 500 });
  }
}
