import { useEffect, useState } from "react";
import { api, type AdminIncident, type IncidentStatus } from "../api/client";

const statusLabel = (status: string) => status === "in_review" ? "Under review" : status === "resolved" ? "Resolved" : "Open";

export function IncidentsModule() {
  const [rows, setRows] = useState<AdminIncident[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const load = async (append = false) => {
    setLoading(true); setError("");
    try {
      const result = await api.listIncidents(append ? rows.length : 0);
      setRows(current => append ? [...current, ...result] : result);
      setMore(result.length === 50);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not load incidents."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Safety operations</p>
        <h1 className="mt-2 font-display text-3xl font-semibold text-ink">Incident review</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink-soft">Review delivered employee reports and record follow-up decisions. Original reports and every review remain in the history.</p></div>
      <button disabled={loading} onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-3 text-sm font-semibold disabled:opacity-40">Refresh incidents</button>
    </header>
    <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">For immediate safety risks, follow your emergency and Operations escalation procedure. Reports saved only on an employee’s phone appear here after successful delivery.</p>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {rows.map(row => <IncidentCard key={row.id} row={row} onSaved={saved => setRows(current => current.map(item => item.id === saved.id ? saved : item))} />)}
    {!rows.length && <p className="rounded-2xl bg-white p-8 text-center text-ink-soft">{loading ? "Loading incidents…" : "No delivered incidents."}</p>}
    {more && <button disabled={loading} onClick={() => void load(true)} className="rounded-xl border border-ink/15 px-5 py-3 text-sm font-semibold">{loading ? "Loading…" : "Load more incidents"}</button>}
  </div>;
}

function IncidentCard({ row, onSaved }: { row: AdminIncident; onSaved: (saved: AdminIncident) => void }) {
  const [status, setStatus] = useState<IncidentStatus>(row.status);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  // A refresh updates the server version, while preserving an unsaved operator note.
  useEffect(() => { setStatus(row.status); }, [row.status, row.version]);
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy || note.trim().length < 10) return;
    setBusy(true); setError(""); setSaved(false);
    try {
      const result = await api.reviewIncident(row.id, { base_version: row.version, status, review_note: note.trim() });
      onSaved(result); setNote(""); setSaved(true);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Review could not be saved. Your note is still here."); }
    finally { setBusy(false); }
  };
  return <article className="rounded-2xl border border-ink/10 bg-white p-6 shadow-soft">
    <div className="flex flex-wrap items-start justify-between gap-3"><div>
      <h2 className="font-display text-xl font-semibold text-ink">{row.service_name || "Employee incident"}</h2>
      <p className="mt-1 text-sm text-ink-soft">{row.reporter_name} · {row.parent_name || "Family not linked"}{row.care_date ? ` · ${row.care_date}` : ""}</p>
      <p className="mt-1 text-xs text-ink-soft">Reported {new Date(row.created_at).toLocaleString("en-IN")}</p></div>
      <div className="flex gap-2"><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">{row.severity.toUpperCase()}</span><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold text-blue">{statusLabel(row.status)}</span></div>
    </div>
    <p className="mt-5 whitespace-pre-wrap rounded-xl bg-cream p-4 text-sm text-ink">{row.description}</p>
    {row.history.length > 0 && <details className="mt-5"><summary className="cursor-pointer text-sm font-semibold text-blue">Review history ({row.history.length})</summary><ol className="mt-3 space-y-3">{row.history.map(review => <li key={review.version} className="rounded-xl border border-ink/10 p-4"><p className="text-xs font-semibold text-ink-soft">{statusLabel(review.status)} · {review.reviewer_name} · {new Date(review.created_at).toLocaleString("en-IN")}</p><p className="mt-2 whitespace-pre-wrap text-sm text-ink">{review.review_note}</p></li>)}</ol></details>}
    <form onSubmit={event => void save(event)} className="mt-5 space-y-4"><fieldset disabled={busy} className="space-y-4">
      <label className="block text-sm font-semibold text-ink">Review status<select value={status} onChange={event => setStatus(event.target.value as IncidentStatus)} className="mt-2 block w-full rounded-xl border border-ink/15 bg-white p-3 font-normal"><option value="open">Open</option><option value="in_review">Under review</option><option value="resolved">Resolved</option></select></label>
      <label className="block text-sm font-semibold text-ink">Follow-up and decision<textarea required minLength={10} maxLength={2000} rows={3} value={note} onChange={event => { setNote(event.target.value); setSaved(false); }} placeholder="Record the action taken, follow-up and reason for this decision." className="mt-2 block w-full rounded-xl border border-ink/15 p-3 font-normal" /></label>
      <button type="submit" disabled={busy || note.trim().length < 10} className="rounded-xl bg-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Saving…" : "Save review"}</button>
    </fieldset></form>
    {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    {saved && <p role="status" className="mt-3 text-sm text-sage">Review saved with its history.</p>}
  </article>;
}
