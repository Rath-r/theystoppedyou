"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { getAddressFromCoords } from "@/lib/geocoding";

const MapPicker = dynamic(() => import("./MapPicker"), {
  ssr: false,
});

const subscribeToHydration = () => () => {};

function currentLocalDateTime() {
  const now = new Date();
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, -1);
}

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
  // Keep the form disabled until React can intercept the browser's native submit.
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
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
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasManualLabel, setHasManualLabel] = useState(Boolean(edit));
  const [address, setAddress] = useState<{ key: string; label: string | null } | null>(null);
  const [mapTarget, setMapTarget] = useState<{ lat: number; lng: number } | null>(
    edit ? { lat: Number(edit.lat), lng: Number(edit.lng) } : null,
  );
  const locationRequest = useRef(0);

  const lat = formData.lat === "" ? NaN : Number(formData.lat);
  const lng = formData.lng === "" ? NaN : Number(formData.lng);
  const hasLocation = Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  const addressKey = hasLocation && !hasManualLabel ? `${lat},${lng}` : null;
  const currentAddress = address?.key === addressKey ? address : null;
  const label = hasManualLabel ? formData.label : currentAddress?.label ?? "";
  const isResolvingAddress = addressKey !== null && currentAddress === null;

  useEffect(() => {
    if (addressKey === null) return;

    const controller = new AbortController();
    getAddressFromCoords(lat, lng, controller.signal)
      .then((label) => {
        if (!controller.signal.aborted) setAddress({ key: addressKey, label });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAddress({ key: addressKey, label: null });
      });

    return () => controller.abort();
  }, [addressKey, lat, lng]);

  function selectLocation(lat: number, lng: number) {
    locationRequest.current++;
    setIsLocating(false);
    setLocationMessage(null);
    setFormData((previous) => ({ ...previous, lat: String(lat), lng: String(lng) }));
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocationMessage("Poloha nie je dostupná. Ťukni na miesto na mape.");
      return;
    }

    const request = ++locationRequest.current;
    setLocationMessage(null);
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (request === locationRequest.current) {
          selectLocation(coords.latitude, coords.longitude);
          setMapTarget({ lat: coords.latitude, lng: coords.longitude });
        }
      },
      () => {
        if (request !== locationRequest.current) return;
        setIsLocating(false);
        setLocationMessage("Poloha nie je dostupná. Ťukni na miesto na mape.");
      },
      { timeout: 8000 },
    );
  }

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    if (name === "label") setHasManualLabel(true);
    if (name === "lat" || name === "lng") {
      locationRequest.current++;
      setIsLocating(false);
      setLocationMessage(null);
    }
    setFormData((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || !hasLocation || (!edit && !driverSlug)) return;
    if (!label.trim()) {
      setSaveError("Vyplň popis zastavenia.");
      return;
    }

    locationRequest.current++;
    setIsLocating(false);
    setIsSubmitting(true);
    setSaveError(null);
    const payload = {
      driverSlug,
      lat,
      lng,
      label: label.trim(),
      occurredAt: edit
        ? formData.occurredAt === edit.occurredAt ? undefined : formData.occurredAt || null
        : formData.occurredAt || currentLocalDateTime(),
      note: formData.note || null,
    };

    try {
      const response = await fetch(edit ? `/api/stops/${edit.id}` : "/api/stops", {
        method: edit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setSaveError(data?.error || "Zastavenie sa nepodarilo uložiť. Skús to znova.");
        setIsSubmitting(false);
        return;
      }

      if (edit) {
        router.replace("/");
      } else {
        router.push("/");
      }
      router.refresh();
    } catch {
      setSaveError("Spojenie sa prerušilo. Skontroluj mapu pred ďalším pokusom.");
      setIsSubmitting(false);
    }
  }

  return (
    <form method="post" onSubmit={handleSubmit} className="space-y-6 rounded-[32px] border border-slate-800 bg-slate-950/95 p-4 shadow-xl shadow-slate-950/40 sm:p-6">
      <fieldset disabled={!isHydrated || isSubmitting} className="min-w-0 space-y-6">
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

        <div className="space-y-2">
          <p className="text-sm text-slate-300">Ťukni na mapu a vyber miesto zastavenia.</p>
          <button
            type="button"
            onClick={locate}
            disabled={isLocating || isSubmitting}
            className="min-h-11 rounded-lg border border-slate-700 px-3 text-sm text-slate-200 hover:bg-slate-800 disabled:opacity-60"
          >
            {isLocating ? "Zisťujem polohu…" : "Použiť moju polohu"}
          </button>
          {locationMessage && <p role="status" className="text-sm text-amber-300">{locationMessage}</p>}

          <MapPicker
            lat={hasLocation ? lat : null}
            lng={hasLocation ? lng : null}
            onChange={selectLocation}
            flyTo={mapTarget}
            disabled={isSubmitting}
          />

          <details className="rounded-lg border border-slate-800">
            <summary className="cursor-pointer px-3 py-3 text-sm text-slate-300">Zadať súradnice ručne</summary>
            <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">
              <label className="text-sm text-slate-300">
                Zemepisná šírka
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  name="lat"
                  value={formData.lat}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-base text-white"
                />
              </label>
              <label className="text-sm text-slate-300">
                Zemepisná dĺžka
                <input
                  type="number"
                  step="any"
                  inputMode="decimal"
                  name="lng"
                  value={formData.lng}
                  onChange={handleChange}
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-base text-white"
                />
              </label>
            </div>
            {!hasLocation && (formData.lat || formData.lng) && (
              <p className="px-3 pb-3 text-sm text-amber-300">Zadaj platnú zemepisnú šírku a dĺžku.</p>
            )}
          </details>
        </div>

        <div>
          <label htmlFor="label" className="block text-sm font-medium mb-2 text-slate-300">
            Popis zastavenia
          </label>
          <input
            type="text"
            id="label"
            name="label"
            value={label}
            onChange={handleChange}
            placeholder={isResolvingAddress ? "Načítavam adresu…" : "Popis zastavenia"}
            required
            className="w-full rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-white placeholder-slate-500 outline-none focus:ring-2 focus:ring-blue-600"
          />
          {currentAddress && !currentAddress.label && (
            <p role="status" className="mt-2 text-sm text-amber-300">
              Adresu sa nepodarilo nájsť. Miesto môžeš pomenovať ručne.
            </p>
          )}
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

        {saveError && <p role="alert" className="rounded bg-rose-900 p-3 text-rose-200">{saveError}</p>}

        <button
          type="submit"
          disabled={isSubmitting || !hasLocation || (!edit && !driverSlug)}
          className="w-full rounded-xl bg-blue-600 px-6 py-3 text-base font-bold text-white shadow-lg shadow-blue-500/20 transition duration-200 hover:bg-blue-500 disabled:opacity-50"
        >
          {isSubmitting ? "Ukladám…" : edit ? "Uložiť zmeny" : "Pridať stopku"}
        </button>
      </fieldset>
    </form>
  );
}
