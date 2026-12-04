"use client";

import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from "react-leaflet";
import { useEffect } from "react";

type Props = {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
  flyTo?: { lat: number; lng: number } | null;
  disabled?: boolean;
};

function ChangeView({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();

  useEffect(() => {
    if (map.getZoom() === 13 && map.getCenter().equals([lat, lng])) return;
    map.flyTo([lat, lng], 13, { duration: 0.6 });
  }, [map, lat, lng]);

  return null;
}

function ClickHandler({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({
    click: (e) => {
      onChange(e.latlng.lat, e.latlng.lng);
    },
  });

  return null;
}

export default function MapPicker({ lat, lng, onChange, flyTo, disabled }: Props) {
  return (
    <div className="h-[clamp(240px,45svh,420px)] w-full overflow-hidden rounded-2xl border border-slate-800">
      <MapContainer
        center={lat !== null && lng !== null ? [lat, lng] : [49.358, 19.613]}
        zoom={13}
        scrollWheelZoom={true}
        className="h-full w-full bg-slate-950"
      >
        <TileLayer attribution="&copy; OpenStreetMap contributors" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
        {!disabled && <ClickHandler onChange={onChange} />}
        {flyTo && <ChangeView lat={flyTo.lat} lng={flyTo.lng} />}
        {lat !== null && lng !== null && (
          <CircleMarker center={[lat, lng]} radius={9} interactive={false} pathOptions={{
            color: "#fff",
            weight: 2,
            fillColor: "#2563eb",
            fillOpacity: 1,
          }} />
        )}
      </MapContainer>
    </div>
  );
}
