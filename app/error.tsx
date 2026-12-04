"use client";

export default function AppError() {
  return (
    <main className="mx-auto max-w-lg space-y-4 px-4 py-12">
      <h1 className="text-2xl font-semibold">Údaje sa nepodarilo načítať</h1>
      <p>Skús stránku načítať znova.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500"
      >
        Skúsiť znova
      </button>
    </main>
  );
}
