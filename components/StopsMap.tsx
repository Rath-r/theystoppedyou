"use client";

import type { DashboardStop } from "@/app/(dashboard)/dashboard-data";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import L from "leaflet";

// Fix na chýbajúce ikonky v Next buildoch
const DefaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});
L.Marker.prototype.options.icon = DefaultIcon;

function DeleteStopButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function deleteStop() {
    if (!window.confirm("Chceš natrvalo zmazať toto zastavenie?")) return;

    setError(null);
    startTransition(async () => {
      try {
        const response = await fetch(`/api/stops/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        if (!response.ok) {
          const data = await response.json().catch(() => null);
          throw new Error(data?.error || "Zastavenie sa nepodarilo zmazať.");
        }
        router.refresh();
      } catch (error) {
        setError(error instanceof Error ? error.message : "Zastavenie sa nepodarilo zmazať.");
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={deleteStop}
        disabled={pending}
        className="mt-2 rounded-md border border-red-300 px-2 py-1 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-60"
      >
        {pending ? "Mažem…" : "Zmazať zastavenie"}
      </button>
      {error && <div role="alert" className="mt-2 text-red-700">{error}</div>}
    </>
  );
}

export default function StopsMap({ stops }: { stops: DashboardStop[] }) {
  const initialView = stops.length
    ? {
        bounds: L.latLngBounds(stops.map(({ lat, lng }) => [lat, lng])),
        boundsOptions: { padding: [50, 50] as L.PointTuple },
      }
    : { center: [48.1486, 17.1077] as L.LatLngTuple, zoom: 9 };

  return (
    <div style={{ height: 520, width: "100%" }}>
      <MapContainer
        {...initialView}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="&copy; OpenStreetMap contributors"
        />
        {stops.map((s) => {
          const markerColor = s.driverColor || "#3b82f6";
          const driverName = s.driverDisplayName || "Vodič";
          const note = s.note?.trim();
          return (
            <CircleMarker
              key={s.id}
              center={[s.lat, s.lng]}
              radius={8}
              pathOptions={{
                color: "#ffffff",
                fillColor: markerColor,
                weight: 2,
                fillOpacity: 0.8,
                opacity: 0.8,
              }}
            >
              <Popup maxWidth={280} maxHeight={300}>
                <div className="space-y-2 break-words text-sm">
                  <div>
                    <strong>{s.label}</strong>
                    <div className="text-xs text-slate-600">{driverName}</div>
                  </div>
                  {s.occurredAtLabel && (
                    <div className="text-slate-600">{s.occurredAtLabel}</div>
                  )}
                  {note && <div className="whitespace-pre-wrap">{note}</div>}
                  {s.canDelete && (
                    <div>
                      <Link
                        href={`/zastavenia/${s.id}/upravit`}
                        className="mr-3 inline-block text-sm font-medium underline"
                      >
                        Upraviť zastavenie
                      </Link>
                      <DeleteStopButton id={s.id} />
                    </div>
                  )}
                </div>
              </Popup>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
