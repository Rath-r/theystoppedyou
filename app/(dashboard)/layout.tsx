import React from "react";
import { getDashboardData } from "./dashboard-data";
import { auth } from "@/auth";
import DashboardShell from "@/components/DashboardShell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session) {
    return <>{children}</>;
  }

  const dashboard = await getDashboardData(Number(session.user?.id));
  if (!dashboard) {
    return <>{children}</>;
  }

  const { currentDriverRecord, drivers, stops, driverStops, daysDriving } = dashboard;
  const currentDriver = {
    id: currentDriverRecord.slug,
    name: currentDriverRecord.display_name,
  };

  const countsByDriver = new Map<string, number>();
  stops.forEach((s) => {
    countsByDriver.set(s.driverId, (countsByDriver.get(s.driverId) || 0) + 1);
  });

  const leaderboard = Array.from(countsByDriver.entries())
    .map(([id, count]) => ({
      id,
      count,
      name: drivers.find((d) => d.slug === id)?.display_name || id,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const friendsMap = new Map<string, { name: string; color?: string }>();
  stops.forEach((stop) => {
    if (stop.driverId === currentDriverRecord.slug) return;
    if (!friendsMap.has(stop.driverId)) {
      friendsMap.set(stop.driverId, {
        name: stop.driverDisplayName || stop.driverId,
        color: stop.driverColor,
      });
    }
  });

  const friends = Array.from(friendsMap.entries()).map(([id, value]) => ({
    id,
    name: value.name,
    color: value.color,
  }));

  return (
    <DashboardShell
      currentDriver={currentDriver}
      daysDriving={daysDriving}
      stopCount={driverStops.length}
      leaderboard={leaderboard}
      friends={friends}
    >
      {children}
    </DashboardShell>
  );
}
