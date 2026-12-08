import { useEffect, useState } from "react";
import { api, type AdminFamily, type AdminInsight } from "../api/client";

export function WellbeingInsights() {
  const [families, setFamilies] = useState<AdminFamily[]>([]);
  const [rows, setRows] = useState<AdminInsight[]>([]);
  const [parentId, setParentId] = useState("");
  const [message, setMessage] = useState("");
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    try { const [familyRows, insightRows] = await Promise.all([api.listFamilies(), api.listWellbeingInsights()]); setFamilies(familyRows); setRows(insightRows); if (!parentId && familyRows[0]) setParentId(familyRows[0].id); setError(""); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to load wellbeing insights"); }
  };
  useEffect(() => { void load(); }, []);
  const create = async () => {
    if (!parentId || message.trim().length < 2) return;
    setBusy(true); setError("");
    try { const row = await api.createWellbeingInsight({ parent_id: parentId, message: message.trim(), is_parent_visible: publish }); setRows(current => [row, ...current]); setMessage(""); setPublish(false); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to create insight"); }
    finally { setBusy(false); }
  };
  const toggle = async (row: AdminInsight) => {
    try { const updated = await api.updateWellbeingInsight(row.id, { is_parent_visible: !row.is_parent_visible }); setRows(current => current.map(item => item.id === updated.id ? updated : item)); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to update insight"); }
  };
  return <div className="space-y-6"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Supportive care</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Wellbeing insights</h1><p className="mt-1 max-w-3xl text-ink-soft">Write human-reviewed, non-diagnostic reflections for parents after a specialist conversation.</p></div><button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh</button></header>{error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}<section className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><h2 className="font-display text-xl font-semibold text-ink">Create a supportive note</h2><div className="mt-4 grid gap-3 md:grid-cols-[1fr_2fr_auto]"><select value={parentId} onChange={event => setParentId(event.target.value)} className="rounded-xl border border-ink/15 bg-white p-3 text-sm"><option value="">Choose parent</option>{families.map(family => <option key={family.id} value={family.id}>{family.display_name}</option>)}</select><textarea value={message} onChange={event => setMessage(event.target.value)} rows={3} placeholder="Example: You have identified a gentle routine that may support your next week." className="resize-none rounded-xl border border-ink/15 p-3 text-sm"/><div className="flex flex-col gap-3"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={publish} onChange={event => setPublish(event.target.checked)}/> Publish now</label><button disabled={busy || !parentId || message.trim().length < 2} onClick={() => void create()} className="rounded-xl bg-blue px-4 py-3 text-sm font-semibold text-white disabled:opacity-40">{busy ? "Saving…" : "Save insight"}</button></div></div></section><section className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><div className="flex items-center justify-between"><h2 className="font-display text-xl font-semibold text-ink">Insight review queue</h2><span className="text-sm text-ink-soft">{rows.length} records</span></div>{rows.length ? <div className="mt-4 space-y-3">{rows.map(row => <article key={row.id} className="rounded-xl border border-ink/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-ink">{row.parent_name}</p><p className="mt-1 text-sm text-ink-soft">{row.message}</p><p className="mt-2 text-xs text-ink-soft">{new Date(row.created_at).toLocaleString("en-IN")}</p></div><button onClick={() => void toggle(row)} className={`rounded-lg px-3 py-2 text-xs font-semibold ${row.is_parent_visible ? "border border-amber-300 text-amber-800" : "bg-blue text-white"}`}>{row.is_parent_visible ? "Unpublish" : "Publish to parent"}</button></div></article>)}</div> : <p className="mt-4 text-sm text-ink-soft">No supportive insights yet.</p>}</section></div>;
}
