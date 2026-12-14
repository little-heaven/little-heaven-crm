import { useEffect, useMemo, useState } from "react";
import { api, type AdminObservation } from "../api/client";

export function ObservationsModule() {
  const [rows, setRows] = useState<AdminObservation[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true); setError("");
    try { setRows(await api.listObservations()); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load observations"); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  const filtered = useMemo(() => rows.filter((row) =>
    `${row.parent_name} ${row.baby_name} ${row.note} ${row.recorder_name || ""}`.toLowerCase().includes(query.toLowerCase())
  ), [rows, query]);
  const review = async (row: AdminObservation, isApproved: boolean) => {
    try {
      const updated = await api.reviewObservation(row.id, { is_approved: isApproved });
      setRows((current) => current.map((item) => item.id === updated.id ? updated : item));
      setMessage(isApproved ? "Observation approved for the parent app." : "Observation withdrawn from the parent app.");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update observation"); }
  };
  return <div className="space-y-6">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Baby care</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Care observations</h1><p className="mt-1 max-w-3xl text-ink-soft">Review staff notes before they become visible in a parent&apos;s care reports.</p></div>
      <button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh observations</button>
    </header>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
    {message && <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">{message}</div>}
    <div className="grid gap-4 sm:grid-cols-3"><Metric label="Total observations" value={String(rows.length)} /><Metric label="Awaiting review" value={String(rows.filter((row) => !row.is_approved).length)} /><Metric label="Published" value={String(rows.filter((row) => row.is_approved).length)} /></div>
    <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft">
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search parent, baby or note" className="w-full max-w-sm rounded-xl border border-ink/15 px-4 py-3 text-sm" />
      {loading ? <p className="p-8 text-center text-ink-soft">Loading observations...</p> : <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[950px] text-left text-sm"><thead className="border-b border-ink/10 text-ink-soft"><tr><th className="py-3">Baby / parent</th><th>Staff note</th><th>Recorded by</th><th>Status</th><th>Recorded</th><th>Action</th></tr></thead><tbody className="divide-y divide-ink/10">{filtered.map((row) => <tr key={row.id}><td className="py-4"><p className="font-semibold text-ink">{row.baby_name}</p><p className="text-xs text-ink-soft">{row.parent_name}</p></td><td className="max-w-[360px] whitespace-normal text-ink-soft">{row.note}</td><td>{row.recorder_name || "Staff"}</td><td><span className={`rounded-full px-3 py-1 text-xs font-semibold ${row.is_approved ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>{row.is_approved ? "Published" : "Pending review"}</span></td><td className="text-ink-soft">{new Date(row.created_at).toLocaleString("en-IN")}</td><td><div className="flex gap-2">{!row.is_approved && <button onClick={() => void review(row, true)} className="rounded-lg bg-blue px-3 py-2 text-xs font-semibold text-white">Approve</button>}{row.is_approved && <button onClick={() => void review(row, false)} className="rounded-lg border border-amber-300 px-3 py-2 text-xs font-semibold text-amber-800">Withdraw</button>}</div></td></tr>)}</tbody></table>{!filtered.length && <p className="p-8 text-center text-ink-soft">No observations found.</p>}</div>}
    </section>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p></div>; }
