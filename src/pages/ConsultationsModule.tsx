import { useEffect, useState } from "react";
import { api, type AdminConsultation, type Caregiver } from "../api/client";

export function ConsultationsModule() {
  const [rows, setRows] = useState<AdminConsultation[]>([]);
  const [specialists, setSpecialists] = useState<Pick<Caregiver,"id"|"display_name"|"qualification_category">[]>([]);
  const [drafts, setDrafts] = useState<Record<string, { specialist_staff_id: string; scheduled_at: string; summary: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [consultations, caregivers] = await Promise.all([api.listConsultations(), api.listSpecialists()]);
      setRows(consultations);
      setSpecialists(caregivers);
      setDrafts(Object.fromEntries(consultations.map((row) => [row.id, { specialist_staff_id: row.specialist_staff_id || "", scheduled_at: toLocalInput(row.scheduled_at), summary: row.publishable_summary || "" }])));
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Unable to load consultations");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const save = async (row: AdminConsultation) => {
    const draft = drafts[row.id];
    if (!draft) return;
    setSaving(row.id);
    try {
      const saved = await api.updateConsultation(row.id, {
        ...(draft.specialist_staff_id&&draft.specialist_staff_id!==row.specialist_staff_id?{specialist_staff_id:draft.specialist_staff_id}:{}),
        ...(draft.scheduled_at&&draft.scheduled_at!==toLocalInput(row.scheduled_at)?{scheduled_at:new Date(draft.scheduled_at).toISOString()}:{}),
        publishable_summary: draft.summary,
      });
      setRows((current) => current.map((item) => item.id === saved.id ? saved : item));
      setMessage("Consultation schedule saved.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Consultation update failed");
    } finally {
      setSaving(null);
    }
  };

  const endCall=async(row:AdminConsultation)=>{
 if(!window.confirm('End this consultation for everyone and disable further joining?'))return;
 setSaving(row.id);
 try{await api.endConsultation(row.id);await load();setMessage('Consultation ended.');}
 catch(reason){setMessage(reason instanceof Error?reason.message:'Could not end the call. Retry before confirming it is closed.');}
 finally{setSaving(null);}
 };
  return <div className="space-y-6">
    <header><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Specialist care</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Consultations</h1><p className="mt-1 text-ink-soft">Schedule parent wellbeing requests, assign verified specialists, and publish an approved summary.</p></header>
    {message && <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">{message}</div>}
    <section className="space-y-4">{loading ? <p className="rounded-xl2 bg-white p-8 text-center text-ink-soft">Loading consultations…</p> : rows.length ? rows.map((row) => { const draft = drafts[row.id] || { specialist_staff_id: "", scheduled_at: "", summary: "" }; return <article key={row.id} className="rounded-xl2 border border-ink/10 bg-white p-6 shadow-soft"><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-mono text-ink-soft">{row.id}</p><h2 className="mt-1 font-display text-xl font-semibold text-ink">{row.parent_name}</h2><p className="mt-1 text-sm text-ink-soft">{row.status === "requested" ? "Awaiting scheduling" : new Date(row.scheduled_at).toLocaleString("en-IN")} · {row.specialist_name || "No specialist assigned"}</p></div><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold capitalize text-blue">{row.status}</span></div><div className="mt-5 grid gap-4 md:grid-cols-3"><label className="text-sm font-semibold text-ink">Specialist<select value={draft.specialist_staff_id} onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: { ...draft, specialist_staff_id: event.target.value } }))} className="mt-2 block w-full rounded-xl border border-ink/15 bg-white p-3 font-normal"><option value="">Select specialist</option>{specialists.map((person) => <option key={person.id} value={person.id}>{person.display_name}</option>)}</select></label><label className="text-sm font-semibold text-ink">Scheduled time<input type="datetime-local" value={draft.scheduled_at} onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: { ...draft, scheduled_at: event.target.value } }))} className="mt-2 block w-full rounded-xl border border-ink/15 p-3 font-normal" /></label><label className="text-sm font-semibold text-ink md:col-span-1">Approved summary<textarea rows={2} value={draft.summary} onChange={(event) => setDrafts((current) => ({ ...current, [row.id]: { ...draft, summary: event.target.value } }))} className="mt-2 block w-full resize-none rounded-xl border border-ink/15 p-3 font-normal" placeholder="Parent-visible summary" /></label></div><button disabled={saving === row.id} onClick={() => void save(row)} className="mt-5 rounded-xl bg-blue px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{saving === row.id ? "Saving…" : "Save consultation"}</button>{row.status!=="ended"&&row.status!=="cancelled"?<button disabled={!!saving} onClick={()=>void endCall(row)} className="ml-3 mt-5 rounded-xl border border-rose-200 px-5 py-3 text-sm font-semibold text-rose-700 disabled:opacity-50">End consultation</button>:null}</article>; }) : <p className="rounded-xl2 bg-white p-8 text-center text-ink-soft">No consultation requests.</p>}</section>
  </div>;
}

function toLocalInput(value: string) {
  if (!value || value === "requested") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
