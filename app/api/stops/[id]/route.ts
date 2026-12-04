import { pool } from "@/lib/db";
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
    if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2_147_483_647) {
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
