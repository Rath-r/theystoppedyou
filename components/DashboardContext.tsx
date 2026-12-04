"use client";
import React, { createContext, useContext, useState } from "react";

type DashboardVisibilityContextValue = {
  visibleDrivers: string[];
  toggleDriverVisibility: (id: string) => void;
};

const DashboardVisibilityContext = createContext<
  DashboardVisibilityContextValue | undefined
>(undefined);

export function DashboardVisibilityProvider({
  friends,
  children,
}: {
  friends: { id: string; name: string; color?: string }[];
  children: React.ReactNode;
}) {
  const [hiddenDrivers, setHiddenDrivers] = useState<string[]>([]);
  const visibleDrivers = friends
    .map((driver) => driver.id)
    .filter((id) => !hiddenDrivers.includes(id));

  const toggleDriverVisibility = (id: string) => {
    setHiddenDrivers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  return (
    <DashboardVisibilityContext.Provider
      value={{ visibleDrivers, toggleDriverVisibility }}
    >
      {children}
    </DashboardVisibilityContext.Provider>
  );
}

export function useDashboardVisibility() {
  const context = useContext(DashboardVisibilityContext);
  if (!context) {
    throw new Error(
      "useDashboardVisibility must be used within a DashboardVisibilityProvider",
    );
  }
  return context;
}
