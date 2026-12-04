import { pool } from "@/lib/db";
import { isStopId } from "@/lib/data";
import { auth } from "@/src/auth";
import { NextResponse } from "next/server";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const userId = Number(session?.user?.id);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json({ error: "Na zmazanie sa prihlás." }, { status: 401 });
    }

    const { id } = await params;
    if (!isStopId(id)) {
      return NextResponse.json({ error: "Neplatné zastavenie." }, { status: 400 });
    }

    const result = await pool.query(
      "DELETE FROM stops WHERE id = $1 AND user_id = $2",
      [id, userId],
    );
    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Zastavenie sa nenašlo." }, { status: 404 });
    }

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Error deleting stop:", error);
    return NextResponse.json(
      { error: "Zastavenie sa nepodarilo zmazať. Skús to znova." },
      { status: 500 },
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    const userId = Number(session?.user?.id);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json({ error: "Na úpravu sa prihlás." }, { status: 401 });
    }

    const { id } = await params;
    if (!isStopId(id)) {
      return NextResponse.json({ error: "Neplatné zastavenie." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const { label, lat, lng, occurredAt, note } = body ?? {};
    if (
      typeof label !== "string" || !label.trim() ||
      typeof lat !== "number" || !Number.isFinite(lat) || Math.abs(lat) > 90 ||
      typeof lng !== "number" || !Number.isFinite(lng) || Math.abs(lng) > 180 ||
      (note != null && typeof note !== "string")
    ) {
      return NextResponse.json({ error: "Skontroluj popis a súradnice zastavenia." }, { status: 400 });
    }

    if (occurredAt != null) {
      const localDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?$/;
      const date = typeof occurredAt === "string" && localDateTime.test(occurredAt)
        ? new Date(`${occurredAt}Z`)
        : null;
      if (!date || !Number.isFinite(date.getTime()) || date.getUTCFullYear() < 1 ||
          date.toISOString().slice(0, 16) !== occurredAt.slice(0, 16)) {
        return NextResponse.json({ error: "Zadaj platný dátum a čas." }, { status: 400 });
      }
    }

    const result = await pool.query(
      `UPDATE stops
       SET label = $3, lat = $4, lng = $5, note = $6,
           occurred_at = CASE WHEN $7 THEN $8::timestamp ELSE occurred_at END
       WHERE id = $1 AND user_id = $2`,
      [id, userId, label.trim(), lat, lng, note ?? null, occurredAt !== undefined, occurredAt ?? null],
    );
    if (result.rowCount === 0) {
      return NextResponse.json({ error: "Zastavenie sa nenašlo." }, { status: 404 });
    }

    return new Response(null, { status: 204 });
  } catch (error) {
    console.error("Error updating stop:", error);
    return NextResponse.json(
      { error: "Zastavenie sa nepodarilo upraviť. Skús to znova." },
      { status: 500 },
    );
  }
}
