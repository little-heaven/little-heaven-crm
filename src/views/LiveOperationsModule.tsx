import { useEffect, useMemo, useState } from "react";
import { api, type AdminBooking } from "../api/client";

const nextStatus: Record<string, string | undefined> = {
  assigned: "caregiver_en_route", caregiver_en_route: "arrived", arrived: "in_progress", in_progress: "completed",
};

export function LiveOperationsModule() {
  const [rows, setRows] = useState<AdminBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const load = async () => {
    setLoading(true); setError("");
    try { setRows(await api.listBookings()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load live operations"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const active = useMemo(() => rows.filter((row) => !["cancelled", "completed", "no_show"].includes(row.status)), [rows]);
  const advance = async (row: AdminBooking) => {
    const status = nextStatus[row.status];
    if (!status) return;
    setBusy(row.id); setError("");
    try { await api.updateBookingStatus(row.id, { status, version: row.version }); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to advance visit status"); }
    finally { setBusy(null); }
  };
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Today's care</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Live Operations</h1><p className="mt-1 max-w-3xl text-ink-soft">Monitor persisted bookings and advance visit status as the care team works.</p></div><button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh visits</button></header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    <div className="grid gap-4 sm:grid-cols-3"><Metric label="Active bookings" value={String(active.length)} /><Metric label="Assigned" value={String(rows.filter((row) => row.status === "assigned").length)} /><Metric label="In progress" value={String(rows.filter((row) => row.status === "in_progress").length)} /></div>
    <section className="overflow-x-auto rounded-xl2 border border-ink/10 bg-white shadow-soft">{loading ? <p className="p-8 text-center text-ink-soft">Loading visits…</p> : <table className="w-full min-w-[980px] text-left text-sm"><thead className="border-b border-ink/10 bg-cream/60 text-ink-soft"><tr><th className="px-5 py-3">Family</th><th className="px-5 py-3">Service & schedule</th><th className="px-5 py-3">Caregiver</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Action</th></tr></thead><tbody className="divide-y divide-ink/10">{rows.map((row) => <tr key={row.id}><td className="px-5 py-4"><p className="font-semibold text-ink">{row.parent_name}</p><p className="text-xs text-ink-soft">{row.baby_name || "Family booking"}</p></td><td className="px-5 py-4"><p className="font-medium">{row.service_name}</p><p className="text-xs text-ink-soft">{new Date(row.scheduled_start).toLocaleString("en-IN")}</p></td><td className="px-5 py-4 text-ink-soft">{row.caregiver_name || "Assignment pending"}</td><td className="px-5 py-4"><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold capitalize text-blue">{row.status.replace(/_/g, " ")}</span></td><td className="px-5 py-4">{nextStatus[row.status] ? <button disabled={busy === row.id} onClick={() => void advance(row)} className="rounded-lg bg-blue px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{busy === row.id ? "Saving…" : `Mark ${nextStatus[row.status]!.replace(/_/g, " ")}`}</button> : <span className="text-xs text-ink-soft">No action</span>}</td></tr>)}</tbody></table>}{!loading && !rows.length && <p className="p-8 text-center text-ink-soft">No persisted bookings found.</p>}</section>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p></div>; }
