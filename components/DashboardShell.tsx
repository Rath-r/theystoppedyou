"use client";

import React, { useState } from "react";
import {
  useDashboardVisibility,
  DashboardVisibilityProvider,
} from "@/components/DashboardContext";
import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";

type Driver = {
  id: string;
  name: string;
  startDate: string;
};

type Stop = {
  id: string;
  driverId: string;
  occurredAt?: string;
  lat: number;
  lng: number;
  label: string;
  note?: string;
  driverDisplayName?: string;
  driverColor?: string;
};

type DashboardShellProps = {
  children: React.ReactNode;
  currentDriver: Driver;
  daysDriving: number;
  driverStops: Stop[];
  leaderboard: Array<{ id: string; name: string; count: number }>;
  friends: Array<{ id: string; name: string; color?: string }>;
};

function SidebarContent({
  currentDriver,
  daysDriving,
  driverStops,
  leaderboard,
  friends,
  closeSidebar,
}: {
  currentDriver: Driver;
  daysDriving: number;
  driverStops: Stop[];
  leaderboard: Array<{ id: string; name: string; count: number }>;
  friends: Array<{ id: string; name: string; color?: string }>;
  closeSidebar?: () => void;
}) {
  const { visibleDrivers, toggleDriverVisibility } = useDashboardVisibility();

  return (
    <div className="h-full bg-slate-950 text-white flex flex-col justify-between">
      <div className="flex flex-col gap-8">
        <div className="rounded-3xl p-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center text-sm font-semibold tracking-wide text-slate-100">
              {currentDriver?.name?.charAt(0) || "?"}
            </div>
            <div>
              <div className="text-sm font-semibold text-slate-100">
                {currentDriver?.name}
              </div>
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                Profil vodiča
              </div>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-900/80 p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                Dni na ceste
              </div>
              <div className="mt-2 text-lg font-semibold text-slate-100">
                {daysDriving}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-900/80 p-3">
              <div className="text-xs text-slate-500 uppercase tracking-wider">
                Zastavenia
              </div>
              <div className="mt-2 text-lg font-semibold text-slate-100">
                {driverStops.length}×
              </div>
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Magneti — Top 3
          </h3>
          <div className="space-y-2">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.id}
                className={`rounded-2xl px-3 py-2 ${entry.id === currentDriver.id ? "bg-slate-900/80" : "bg-slate-900/50"}`}
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-semibold text-slate-100">
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"} {entry.name}
                  </span>
                  <span className="text-slate-400">{entry.count}×</span>
                </div>
                {entry.id === currentDriver.id && (
                  <div className="mt-1 text-xs text-slate-400">To si ty!</div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            Sleduješ
          </h3>
          <div className="flex flex-col gap-2.5">
            {friends.length === 0 && (
              <div className="text-sm text-slate-500">Žiadni</div>
            )}
            {friends.map((f) => {
              const checked = visibleDrivers.includes(f.id);
              return (
                <label
                  key={f.id}
                  className={`flex items-center gap-3 text-sm rounded-2xl px-3 py-2 transition-colors ${checked ? "bg-slate-900/80 text-white" : "bg-slate-900/50 text-slate-500"}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => {
                      toggleDriverVisibility(f.id);
                      closeSidebar?.();
                    }}
                    className="accent-blue-500 w-4 h-4"
                  />
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ background: f.color || "#94a3b8" }}
                  />
                  <span className="flex-1 text-left">{f.name}</span>
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 mt-auto pt-6 border-t border-slate-900">
        <Link
          href="/pridat"
          className="hidden w-full rounded-xl bg-blue-600 py-3 text-center text-sm font-semibold text-white shadow-md shadow-blue-500/20 transition hover:bg-blue-500 md:block"
        >
          Pridať zastavenie
        </Link>
        <Link
          href="/nastavenia"
          onClick={() => closeSidebar?.()}
          className="w-full flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white py-2 transition duration-200"
        >
          Nastavenia profilu
        </Link>
        <Link
          href="/"
          onClick={() => closeSidebar?.()}
          className="w-full flex items-center justify-center gap-2 text-sm text-slate-400 hover:text-white py-2 transition duration-200"
        >
          Hlavná mapa
        </Link>
        <SignOutButton className="w-full text-center text-xs text-slate-500 hover:text-red-400 bg-transparent px-0 py-1" />
      </div>
    </div>
  );
}

export default function DashboardShell({
  children,
  currentDriver,
  daysDriving,
  driverStops,
  leaderboard,
  friends,
}: DashboardShellProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  return (
    <DashboardVisibilityProvider friends={friends}>
      <div className="relative flex w-screen h-screen overflow-hidden bg-[#0b0f19] text-white">
        <div className="flex-1 w-full h-full overflow-y-auto">{children}</div>

        <button
          type="button"
          onClick={() => setIsSidebarOpen((prev) => !prev)}
          className="absolute right-4 top-4 z-[9998] flex size-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900/90 text-white shadow-xl md:hidden"
          aria-label="Otvoriť postranné menu"
          aria-expanded={isSidebarOpen}
          aria-controls="dashboard-sidebar"
        >
          ☰
        </button>

        {isSidebarOpen && (
          <div
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 z-[9990] block md:hidden"
          />
        )}

        <aside
          id="dashboard-sidebar"
          aria-label="Postranné menu"
          className={`fixed md:relative top-0 right-0 h-full w-[min(300px,100%)] sm:w-[360px] bg-[#0b0f19] border-l border-slate-900 flex flex-col justify-between p-6 shrink-0 transition-transform duration-300 ease-in-out shadow-2xl overflow-y-auto pb-8 ${
            isSidebarOpen
              ? "visible translate-x-0"
              : "invisible translate-x-full md:visible md:translate-x-0"
          } z-[9999]`}
        >
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Zavrieť postranné menu"
            className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-xl text-white md:hidden"
          >
            ×
          </button>
          <SidebarContent
            currentDriver={currentDriver}
            daysDriving={daysDriving}
            driverStops={driverStops}
            leaderboard={leaderboard}
            friends={friends}
            closeSidebar={() => setIsSidebarOpen(false)}
          />
        </aside>
      </div>
    </DashboardVisibilityProvider>
  );
}
