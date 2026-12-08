import { FormEvent, useEffect, useState } from "react";
import { api, type Service, type ServiceInput } from "../api/client";

const money = (value: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 0 }).format(value);
const emptyService: ServiceInput = { name: "", category: "baby_care", duration_minutes: 60, base_price: 500, currency: "INR", requires_qualification: null, positioning: null, features: [""], plan_days: 30, allows_caregiver_preference: false, is_active: true };

function ServiceForm({ initial, title, busy, onCancel, onSave }: { initial: ServiceInput; title: string; busy: boolean; onCancel: () => void; onSave: (value: ServiceInput) => Promise<void> }) {
  const [form, setForm] = useState<ServiceInput>(() => ({ ...initial, base_price: Math.round(initial.base_price), features: [...initial.features] }));
  const inputClass = "mt-1 w-full rounded-xl border border-ink/15 bg-white px-3 py-2.5 text-sm text-ink outline-none focus:border-blue";
  const set = <K extends keyof ServiceInput>(key: K, value: ServiceInput[K]) => setForm(current => ({ ...current, [key]: value }));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await onSave({ ...form, name: form.name.trim(), category: form.category.trim(), currency: form.currency.trim().toUpperCase(), positioning: form.positioning?.trim() || null, requires_qualification: form.requires_qualification?.trim() || null, features: form.features.map(value => value.trim()).filter(Boolean) });
  };
  return <form onSubmit={event => void submit(event)} className="rounded-xl2 border border-rose-200 bg-white p-6 shadow-soft">
    <div className="flex items-center justify-between gap-4"><h2 className="font-display text-2xl font-semibold text-ink">{title}</h2><button type="button" onClick={onCancel} className="text-sm font-semibold text-ink-soft">Cancel</button></div>
    <div className="mt-5 grid gap-4 md:grid-cols-2">
      <label className="text-sm font-medium text-ink">Service name<input required minLength={2} value={form.name} onChange={e => set("name", e.target.value)} className={inputClass}/></label>
      <label className="text-sm font-medium text-ink">Category<input required value={form.category} onChange={e => set("category", e.target.value)} placeholder="baby_care" className={inputClass}/></label>
      <label className="text-sm font-medium text-ink">Price (whole rupees)<input required min={0} step="1" type="number" value={form.base_price} onChange={e => set("base_price", Math.max(0, Math.round(Number(e.target.value))))} className={inputClass}/></label>
      <label className="text-sm font-medium text-ink">Currency<input required minLength={3} maxLength={3} value={form.currency} onChange={e => set("currency", e.target.value)} className={inputClass}/></label>
      <label className="text-sm font-medium text-ink">Plan length (days)<input required min={1} max={365} type="number" value={form.plan_days} onChange={e => set("plan_days", Number(e.target.value))} className={inputClass}/></label>
      <label className="text-sm font-medium text-ink">Duration (minutes)<input required min={1} type="number" value={form.duration_minutes} onChange={e => set("duration_minutes", Number(e.target.value))} className={inputClass}/></label>
      <label className="text-sm font-medium text-ink md:col-span-2">Short description<input value={form.positioning || ""} onChange={e => set("positioning", e.target.value)} maxLength={255} className={inputClass}/></label>
      <label className="text-sm font-medium text-ink md:col-span-2">Required qualification<input value={form.requires_qualification || ""} onChange={e => set("requires_qualification", e.target.value)} className={inputClass}/></label>
    </div>
    <fieldset className="mt-5"><legend className="text-sm font-semibold text-ink">Service inclusions</legend><div className="mt-2 space-y-2">{form.features.map((feature, index) => <div key={index} className="flex gap-2"><input value={feature} onChange={e => set("features", form.features.map((value, itemIndex) => itemIndex === index ? e.target.value : value))} placeholder={`Inclusion ${index + 1}`} className={inputClass.replace("mt-1 ", "")}/><button type="button" onClick={() => set("features", form.features.filter((_, itemIndex) => itemIndex !== index))} className="rounded-xl border border-red-200 px-3 text-red-600" aria-label={`Remove inclusion ${index + 1}`}>×</button></div>)}</div><button type="button" onClick={() => set("features", [...form.features, ""])} className="mt-3 text-sm font-semibold text-blue">+ Add inclusion</button></fieldset>
    <div className="mt-5 flex flex-wrap gap-5 text-sm text-ink"><label className="flex items-center gap-2"><input type="checkbox" checked={form.allows_caregiver_preference} onChange={e => set("allows_caregiver_preference", e.target.checked)}/> Allow caregiver preference</label><label className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={e => set("is_active", e.target.checked)}/> Active in parent app</label></div>
    <button disabled={busy} className="mt-6 rounded-xl bg-blue px-6 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save service"}</button>
  </form>;
}

export function Services() {
  const [rows, setRows] = useState<Service[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<Service | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const load = () => api.listAdminServices().then(setRows).catch(reason => setError(reason instanceof Error ? reason.message : "Unable to load services"));
  useEffect(() => { void load(); }, []);
  const save = async (value: ServiceInput) => {
    setBusy(true); setError(null);
    try {
      const saved = editing === "new" ? await api.createService(value) : await api.updateService((editing as Service).id, value);
      setRows(current => editing === "new" ? [...current, saved] : current.map(row => row.id === saved.id ? saved : row));
      setEditing(null);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Unable to save service"); }
    finally { setBusy(false); }
  };
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Catalogue</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Service plans</h1><p className="mt-1 text-ink-soft">Manage the live parent-app catalogue, prices and inclusions.</p></div><button onClick={() => setEditing("new")} className="rounded-xl bg-ink px-5 py-3 text-sm font-semibold text-white">Add service</button></div>
    {error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {editing && <ServiceForm key={editing === "new" ? "new" : editing.id} title={editing === "new" ? "Add service" : `Edit ${editing.name}`} initial={editing === "new" ? emptyService : editing} busy={busy} onCancel={() => setEditing(null)} onSave={save}/>} 
    <div className="grid gap-5 lg:grid-cols-2">{rows.map((row, index) => <article key={row.id} className={`overflow-hidden rounded-xl2 border bg-white shadow-soft ${row.is_active ? "border-ink/10" : "border-ink/5 opacity-70"}`}><div className="h-2 bg-gradient-to-r from-rose-300 via-orange-200 to-blue-soft"/><div className="p-6"><div className="flex items-start justify-between gap-4"><div><span className="text-xs font-semibold uppercase tracking-[.18em] text-ink-soft">Plan {index + 1}</span><h2 className="mt-1 font-display text-2xl font-semibold text-ink">{row.name}</h2><p className="mt-2 text-sm text-ink-soft">{row.positioning || "No description added"}</p></div><div className="text-right"><p className="font-display text-xl font-semibold text-ink">{money(row.base_price, row.currency)}</p><p className="text-xs text-ink-soft">{row.plan_days} days</p></div></div><div className="mt-5 flex flex-wrap gap-2"><span className="rounded-full bg-cream px-3 py-1 text-xs font-medium text-ink-soft">{row.category.replace(/_/g, " ")}</span><span className={`rounded-full px-3 py-1 text-xs font-medium ${row.is_active ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-600"}`}>{row.is_active ? "Active" : "Inactive"}</span>{row.allows_caregiver_preference && <span className="rounded-full bg-rose-100 px-3 py-1 text-xs font-medium text-rose-700">Caregiver preference</span>}</div><div className="mt-5 grid grid-cols-2 gap-3"><button onClick={() => setExpanded(expanded === row.id ? null : row.id)} className="rounded-xl border border-ink/15 px-4 py-2.5 text-sm font-semibold text-ink">{expanded === row.id ? "Hide inclusions" : "View inclusions"}</button><button onClick={() => setEditing(row)} className="rounded-xl bg-blue px-4 py-2.5 text-sm font-semibold text-white">Edit service</button></div>{expanded === row.id && <ul className="mt-4 space-y-2 border-t border-ink/10 pt-4">{row.features.length ? row.features.map((feature, featureIndex) => <li key={`${feature}-${featureIndex}`} className="flex gap-2 text-sm text-ink-soft"><span className="text-sage">✓</span>{feature}</li>) : <li className="text-sm text-ink-soft">No inclusions added.</li>}</ul>}</div></article>)}{!rows.length && !error && <p className="py-10 text-ink-soft">No services found.</p>}</div>
  </div>;
}
