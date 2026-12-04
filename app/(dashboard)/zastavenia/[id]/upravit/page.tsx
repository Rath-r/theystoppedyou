import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { isStopId } from "@/lib/data";
import { pool } from "@/lib/db";
import AddStopForm from "../../../pridat/AddStopForm";

export default async function EditStopPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  const userId = Number(session?.user?.id);
  if (!Number.isSafeInteger(userId) || userId <= 0) redirect("/");

  const { id } = await params;
  if (!isStopId(id)) notFound();

  const { rows: [stop] } = await pool.query<{
    label: string;
    lat: number;
    lng: number;
    occurred_at: string | null;
    note: string | null;
  }>(
    `SELECT label, lat, lng, to_char(occurred_at, 'YYYY-MM-DD"T"HH24:MI:SS.MS') AS occurred_at, note
     FROM stops WHERE id = $1 AND user_id = $2`,
    [id, userId],
  );
  if (!stop) notFound();

  return (
    <main className="mx-auto w-full max-w-4xl space-y-4 px-3 py-6 sm:px-6">
      <Link href="/" className="text-sm text-slate-400 hover:text-white">
        Späť na mapu
      </Link>
      <h1 className="text-3xl font-semibold">Upraviť zastavenie</h1>
      <AddStopForm
        edit={{
          id,
          label: stop.label,
          lat: String(stop.lat),
          lng: String(stop.lng),
          occurredAt: stop.occurred_at ?? "",
          note: stop.note ?? "",
        }}
      />
    </main>
  );
}
