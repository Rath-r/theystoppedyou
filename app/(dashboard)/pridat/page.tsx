import { auth } from "@/auth";
import { getDriversForUser } from "@/lib/data";
import AddStopForm from "./AddStopForm";
import { redirect } from "next/navigation";

export default async function AddStopPage() {
  const session = await auth();
  const userId = Number(session?.user?.id);

  if (!session?.user?.id || !Number.isSafeInteger(userId) || userId <= 0) {
    redirect("/");
  }

  const driversRows = await getDriversForUser(userId);
  if (driversRows.length === 0) redirect("/nastavenia");

  const drivers = driversRows.map((driver) => ({
    slug: driver.slug,
    displayName: driver.display_name,
  }));

  return (
    <main className="min-h-full flex-1 w-full bg-[#0b0f19] text-slate-100 font-sans py-6 sm:py-10 px-3 sm:px-6">
      <div className="w-full space-y-6 md:space-y-10">
        <div className="rounded-[32px] border border-slate-800 bg-slate-950/95 p-4 sm:p-6 md:p-8 shadow-xl shadow-slate-950/40">
          <h1 className="text-4xl font-semibold text-slate-100">Zaznamenaj zastavenie</h1>
        </div>

        <div className="w-full rounded-[32px] border border-slate-800 bg-slate-950/95 p-3 sm:p-4 md:p-6 shadow-xl shadow-slate-950/40">
          <AddStopForm drivers={drivers} />
        </div>
      </div>
    </main>
  );
}
