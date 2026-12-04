"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { getAddressFromCoords } from "@/lib/geocoding";

const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
});

type DriverOption = {
  slug: string;
  displayName: string;
};

type FormData = {
  driverSlug: string;
  label: string;
  lat: string;
  lng: string;
  occurredAt: string;
  note: string;
};

type AddStopFormProps =
  | { drivers: DriverOption[]; edit?: never }
  | { drivers?: never; edit: Omit<FormData, "driverSlug"> & { id: string } };

export default function AddStopForm({ drivers, edit }: AddStopFormProps) {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    driverSlug: "",
    label: edit?.label ?? "",
    lat: edit?.lat ?? "",
    lng: edit?.lng ?? "",
    occurredAt: edit?.occurredAt ?? "",
    note: edit?.note ?? "",
  });
  const driverSlug = drivers?.length === 1 ? drivers[0].slug : formData.driverSlug;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [isResolvingAddress, setIsResolvingAddress] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [hasManualLabel, setHasManualLabel] = useState(Boolean(edit));
  const [labelError, setLabelError] = useState(false);
  const [mapTarget, setMapTarget] = useState<{
    lat: number;
    lng: number;
  } | null>(edit ? { lat: Number(edit.lat), lng: Number(edit.lng) } : null);

  useEffect(() => {
    const lat = Number(formData.lat);
    const lng = Number(formData.lng);

    if (!formData.lat || !formData.lng || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    if (hasManualLabel && formData.label.trim().length > 0) {
      return;
    }

    let cancelled = false;

    async function fetchAddress() {
      setIsResolvingAddress(true);

      try {
        const newLabel = await getAddressFromCoords(lat, lng);
        if (cancelled) return;

        if (newLabel) {
          setFormData((prev) => {
            if (hasManualLabel && prev.label.trim().length > 0) {
              return prev;
            }
            return { ...prev, label: newLabel };
          });
        }
      } catch {
        if (!cancelled) {
          setMessage("Nepodarilo sa získať adresu z GPS súradníc.");
        }
      } finally {
        if (!cancelled) {
          setIsResolvingAddress(false);
        }
      }
    }

    fetchAddress();

    return () => {
      cancelled = true;
    };
  }, [formData.lat, formData.lng, formData.label, hasManualLabel]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;

    if (name === "label") {
      setHasManualLabel(true);
      setLabelError(value.trim().length === 0);
    }

    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setMessage(null);

    try {
      const latVal = parseFloat(formData.lat);
      const lngVal = parseFloat(formData.lng);
      const nowDateTime = new Date().toISOString();

      if (!formData.label.trim()) {
        setLabelError(true);
        setMessage("Vyplň popis zastavenia.");
        setIsSubmitting(false);
        return;
      }

      if (!Number.isFinite(latVal) || !Number.isFinite(lngVal) || Math.abs(latVal) > 90 || Math.abs(lngVal) > 180) {
        setMessage("Zadaj platnú zemepisnú šírku a dĺžku.");
        setIsSubmitting(false);
        return;
      }

      const payload = {
        driverSlug,
        lat: latVal,
        lng: lngVal,
        label: formData.label,
        occurredAt: edit
          ? formData.occurredAt === edit.occurredAt ? undefined : formData.occurredAt || null
          : formData.occurredAt || nowDateTime,
        note: formData.note || null,
      };

      const response = await fetch(edit ? `/api/stops/${edit.id}` : "/api/stops", {
        method: edit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok && edit) {
        router.replace("/");
        router.refresh();
      } else if (response.ok) {
        setMessage("Zastavenie bolo úspešne uložené!");
        setMapTarget({
          lat: parseFloat(formData.lat),
          lng: parseFloat(formData.lng),
        });
        setFormData((prev) => ({
          ...prev,
          label: "",
          note: "",
          lat: "",
          lng: "",
        }));
        setHasManualLabel(false);
        // Redirect back to dashboard
        router.push("/");
      } else {
        const errorData = await response.json();
        setMessage(errorData.error || "Chyba pri ukladaní zastavenia.");
      }
    } catch {
      setMessage("Chyba siete. Skúste to znovu.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 rounded-[32px] border border-slate-800 bg-slate-950/95 p-6 shadow-xl shadow-slate-950/40">
      {drivers && drivers.length > 1 && (
        <div>
          <label htmlFor="driverSlug" className="block text-sm font-medium mb-2 text-slate-300">
            Šofér
          </label>
          <select
            id="driverSlug"
            name="driverSlug"
            value={formData.driverSlug}
            onChange={handleChange}
            required
            className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
          >
            <option value="">Vyber vodiča</option>
            {drivers.map((driver) => (
              <option key={driver.slug} value={driver.slug}>
                {driver.displayName}
              </option>
            ))}
          </select>
        </div>
      )}

      <div>
        <label htmlFor="label" className="block text-sm font-medium mb-2 text-slate-300">
          Popis zastavenia
        </label>
        <input
          type="text"
          id="label"
          name="label"
          value={formData.label}
          onChange={handleChange}
          placeholder={isResolvingAddress ? "Načítavam adresu..." : "Popis zastavenia"}
          required
          className={`w-full rounded-xl bg-slate-900 px-4 py-3 text-white placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition ${
            labelError ? "border-red-500" : "border border-slate-800"
          }`}
        />
        {labelError && <p className="text-xs text-red-400 mt-1">Popis zastavenia je povinný.</p>}
      </div>

      <div className="space-y-2">
        <p className="text-sm text-slate-400">Klikni na mapu pre výber polohy</p>
        <div className="flex gap-2 items-center">
          <button
            type="button"
            onClick={() => {
              setMessage(null);
              if (!navigator.geolocation) {
                setMessage("Tvoje zariadenie nepodporuje zisťovanie polohy.");
                return;
              }

              setIsLocating(true);

              navigator.geolocation.getCurrentPosition(
                (position) => {
                  const newLat = position.coords.latitude;
                  const newLng = position.coords.longitude;

                  setFormData((prev) => ({
                    ...prev,
                    lat: String(newLat),
                    lng: String(newLng),
                  }));
                  setMapTarget({ lat: newLat, lng: newLng });
                  setIsLocating(false);
                },
                (error) => {
                  switch (error.code) {
                    case error.PERMISSION_DENIED:
                      setMessage("Nepovolila si prístup k polohe.");
                      break;
                    case error.POSITION_UNAVAILABLE:
                      setMessage("Polohu sa nepodarilo získať.");
                      break;
                    default:
                      setMessage("Nepodarilo sa zistiť polohu.");
                      break;
                  }
                  setIsLocating(false);
                },
              );
            }}
            disabled={isLocating || isSubmitting}
            className="text-xs text-slate-300 hover:text-slate-100 disabled:text-slate-600"
          >
            {isLocating ? "Zisťujem polohu..." : "📍 Použiť moju polohu"}
          </button>
        </div>

        <MapPicker
          lat={formData.lat ? parseFloat(formData.lat) : null}
          lng={formData.lng ? parseFloat(formData.lng) : null}
          onChange={(lat, lng) => {
            setFormData((prev) => ({
              ...prev,
              lat: String(lat),
              lng: String(lng),
            }));
            setMapTarget({ lat, lng });
          }}
          flyTo={mapTarget}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="lat" className="block text-sm font-medium mb-2 text-slate-300">
            Zemepisná šírka (lat)
          </label>
          <input
            type="number"
            step="any"
            id="lat"
            name="lat"
            value={formData.lat}
            onChange={handleChange}
            required
            className="w-full rounded-xl bg-slate-900 px-4 py-3 text-white border border-slate-800 placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
          />
        </div>
        <div>
          <label htmlFor="lng" className="block text-sm font-medium mb-2 text-slate-300">
            Zemepisná dĺžka (lng)
          </label>
          <input
            type="number"
            step="any"
            id="lng"
            name="lng"
            value={formData.lng}
            onChange={handleChange}
            required
            className="w-full rounded-xl bg-slate-900 px-4 py-3 text-white border border-slate-800 placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
          />
        </div>
      </div>

      <div>
        <label htmlFor="occurredAt" className="block text-sm font-medium mb-2 text-slate-300">
          Dátum a čas (voliteľné)
        </label>
        <input
          type="datetime-local"
          step={edit ? "0.001" : undefined}
          id="occurredAt"
          name="occurredAt"
          value={formData.occurredAt}
          onChange={handleChange}
          className="w-full rounded-xl bg-slate-900 px-4 py-3 text-white border border-slate-800 placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
        />
      </div>

      <div>
        <label htmlFor="note" className="block text-sm font-medium mb-2 text-slate-300">
          Poznámka (voliteľné)
        </label>
        <textarea
          id="note"
          name="note"
          value={formData.note}
          onChange={handleChange}
          rows={3}
          className="w-full rounded-xl bg-slate-900 px-4 py-3 text-white border border-slate-800 placeholder-slate-500 focus:border-transparent focus:ring-2 focus:ring-blue-600 outline-none transition"
        />
      </div>

      {message && <div className={`p-3 rounded ${message.includes("úspešne") ? "bg-emerald-900 text-emerald-300" : "bg-rose-900 text-rose-300"}`}>{message}</div>}

      <button
        type="submit"
        disabled={isSubmitting || !formData.lat || !formData.lng || (!edit && !driverSlug)}
        className="w-full rounded-xl bg-blue-600 px-6 py-3 text-base font-bold text-white shadow-lg shadow-blue-500/20 transition duration-200 hover:bg-blue-500 disabled:opacity-50"
      >
        {isSubmitting ? "Ukladám…" : edit ? "Uložiť zmeny" : "Pridať stopku"}
      </button>
    </form>
  );
}
