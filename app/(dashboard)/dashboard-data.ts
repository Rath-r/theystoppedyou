import { cache } from "react";
import { calculateDaysDriving, fetchStops, getDrivers } from "@/lib/data";

export type DashboardStop = {
  id: string;
  canDelete: boolean;
  driverId: string;
  occurredAt?: string;
  occurredAtLabel?: string;
  lat: number;
  lng: number;
  label: string;
  note?: string;
  driverDisplayName?: string;
  driverColor?: string;
};

export const getDashboardData = cache(async (userId: number) => {
  const [drivers, stopRows] = await Promise.all([
    getDrivers(),
    fetchStops(userId),
  ]);
  const currentDriverRecord = drivers.find(
    (driver) => driver.owner_user_id === userId,
  );
  if (!currentDriverRecord) return null;

  const driverLookup = new Map(drivers.map((driver) => [driver.id, driver.slug]));
  const stops: DashboardStop[] = stopRows.map((s) => ({
    id: String(s.id),
    canDelete: s.user_id === userId,
    driverId: driverLookup.get(s.driver_id) || currentDriverRecord.slug,
    occurredAt: s.occurred_at || undefined,
    occurredAtLabel: s.occurredAtLabel ?? undefined,
    lat: s.lat,
    lng: s.lng,
    label: s.label,
    note: s.note || undefined,
    driverDisplayName: s.driverName || currentDriverRecord.display_name,
    driverColor: s.driverColor || "#3b82f6",
  }));

  const daysDriving = calculateDaysDriving(currentDriverRecord.start_date);
  const driverStops = stops.filter(
    (s) => s.driverId === currentDriverRecord.slug,
  );

  return { currentDriverRecord, drivers, stops, driverStops, daysDriving };
});
