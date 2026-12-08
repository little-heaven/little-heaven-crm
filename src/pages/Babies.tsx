import { useEffect, useState } from "react";
import { api, type AdminBaby } from "../api/client";

function age(dateOfBirth: string) {
  const born = new Date(`${dateOfBirth}T00:00:00`);
  const months = Math.max(0, (new Date().getFullYear() - born.getFullYear()) * 12 + new Date().getMonth() - born.getMonth());
  if (months < 1) return "Newborn";
  if (months < 24) return `${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? "" : "s"}, ${months % 12} months`;
}

export function Babies() {
  const [rows, setRows] = useState<AdminBaby[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { api.listBabies().then(setRows).catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load babies")); }, []);
  return <div className="space-y-6">
    <div><h1 className="font-display text-2xl font-semibold text-ink">Babies</h1><p className="mt-1 text-ink-soft">Children profiles linked to registered Little Heaven families.</p></div>
    {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{rows.map(row => <article key={row.id} className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><div className="flex items-center gap-4"><div className="flex h-14 w-14 items-center justify-center rounded-full bg-blue-soft font-display text-xl font-semibold text-blue">{row.display_name.slice(0, 1).toUpperCase()}</div><div><h2 className="font-display text-xl font-semibold text-ink">{row.display_name}</h2><p className="text-sm text-ink-soft">{age(row.date_of_birth)}</p></div></div><dl className="mt-5 space-y-3 border-t border-ink/10 pt-4 text-sm"><div className="flex justify-between gap-4"><dt className="text-ink-soft">Date of birth</dt><dd className="font-medium text-ink">{new Date(`${row.date_of_birth}T00:00:00`).toLocaleDateString("en-IN")}</dd></div><div className="flex justify-between gap-4"><dt className="text-ink-soft">Parent</dt><dd className="text-right font-medium text-ink">{row.parent_name}</dd></div><div className="flex justify-between gap-4"><dt className="text-ink-soft">Phone</dt><dd className="font-medium text-ink">{row.parent_phone}</dd></div><div className="flex justify-between gap-4"><dt className="text-ink-soft">Email</dt><dd className="max-w-44 truncate font-medium text-ink" title={row.parent_email || undefined}>{row.parent_email || "Not provided"}</dd></div></dl></article>)}</div>
    {!rows.length && !error && <div className="rounded-xl2 border border-ink/10 bg-white p-10 text-center text-ink-soft">No baby profiles found.</div>}
  </div>;
}
