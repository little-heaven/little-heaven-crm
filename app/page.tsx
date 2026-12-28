"use client";
import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { StatCard, STATUS_STYLE, inputCls, Field, Select } from "@/components/ui";
import { STATUSES, type Lead } from "@/lib/leads";
import CustomFieldInputs, { ManageFields, useFieldDefs } from "@/components/CustomFields";
import type { FieldDef, FieldValues } from "@/lib/fieldTypes";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function AddLead({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: "", phone: "", city: "Bengaluru", plan: "", need: "" });
  const defs = useFieldDefs("lead");
  const [custom, setCustom] = useState<FieldValues>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, custom }) });
    if (r.ok) { onDone(); return; }
    setErr((await r.json().catch(() => ({}))).error || "Could not save"); setBusy(false);
  }
  return (
    <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <h2 className="text-lg font-bold text-gray-900">Add a lead</h2>
        <Field label="Name"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus /></Field>
        <Field label="Mobile"><input className={inputCls} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City"><input className={inputCls} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
          <Field label="Plan"><input className={inputCls} value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} /></Field>
        </div>
        <Field label="What they need"><textarea className={inputCls} rows={3} value={f.need} onChange={(e) => setF({ ...f, need: e.target.value })} /></Field>
        <div className="flex items-center justify-between"><span className="text-[11px] font-bold text-gray-500 uppercase tracking-wide">Extra details</span><ManageFields entity="lead" label={defs.length ? "Manage fields" : "+ Add a field"} /></div>
        <CustomFieldInputs defs={defs} values={custom} onChange={setCustom} />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="text-xs font-bold text-gray-600 border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-100">Cancel</button>
          <button disabled={busy} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-4 py-2 rounded-lg disabled:opacity-60">Save lead</button>
        </div>
      </form>
    </div>
  );
}

const DOT: Record<string, string> = { new: "bg-blue-500", contacted: "bg-amber-500", qualified: "bg-indigo-500", booked: "bg-emerald-500", lost: "bg-gray-400" };
const prettyDate = (d: string) => { const t = new Date(`${d}T00:00:00`); return isNaN(t.getTime()) ? d : t.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-[11px] font-bold text-gray-400 uppercase tracking-wide">{label}</dt><dd className="text-sm text-gray-900 mt-0.5">{children}</dd></div>;
}

function Row({ l, defs, onChange }: { l: Lead; defs: FieldDef[]; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [cv, setCv] = useState<FieldValues>((l.custom as FieldValues) || {});
  const [cvErr, setCvErr] = useState("");
  const patch = async (body: object) => { await fetch(`/api/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); onChange(); };
  const first = l.name.split(" ")[0];
  const wa = `https://wa.me/91${l.phone}?text=${encodeURIComponent(`Hi ${first}, this is Little Heaven. Thanks for your enquiry${l.plan ? ` about ${l.plan}` : ""}. How can we help?`)}`;
  // "Add-ons: A, B, C" from the booking form is shown as chips.
  const addons = l.need.startsWith("Add-ons:") ? l.need.slice(8).split(",").map((x) => x.trim()).filter(Boolean) : null;
  return (
    <>
      <tr className={`border-b border-gray-100 cursor-pointer ${open ? "bg-slate-50" : "hover:bg-gray-50"}`} onClick={() => setOpen(!open)}>
        <td className="px-4 py-3"><div className="flex items-center gap-3"><span className={`w-2 h-2 rounded-full flex-none ${DOT[l.status]}`} /><div><p className="text-sm font-semibold text-gray-900">{l.name}</p><p className="text-xs text-gray-400">{l.city || "—"}</p></div></div></td>
        <td className="px-4 py-3 text-sm text-gray-700 whitespace-nowrap">{l.phone}</td>
        <td className="px-4 py-3 text-sm text-gray-700">{l.plan || "—"}</td>
        <td className="px-4 py-3 text-xs text-gray-500">{l.source}{(l.visit as { source?: string } | undefined)?.source && <span className="block text-[11px] text-blue-700 font-semibold">via {(l.visit as { source?: string }).source}</span>}</td>
        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
          <Select value={l.status} onChange={(e) => patch({ status: e.target.value })} className={`!text-xs !font-bold uppercase !rounded-full ${STATUS_STYLE[l.status]}`}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </td>
        <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{fmt(l.createdAt)}</td>
        <td className="px-4 py-3 text-gray-400 text-xs">{open ? "▲" : "▼"}</td>
      </tr>
      {open && (
        <tr className="bg-slate-50 border-b border-gray-200">
          <td colSpan={7} className="px-4 py-5">
            <div className="grid lg:grid-cols-5 gap-4">
              <div className="lg:col-span-3 space-y-4">
                <section className="bg-white rounded-xl border border-gray-200 p-4">
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Enquiry</h3>
                  <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
                    <Info label="Plan">{l.plan || "—"}</Info>
                    {l.mode && <Info label="Care group">{l.mode}</Info>}
                    {l.startDate && <Info label="Wants to start">{prettyDate(l.startDate)}</Info>}
                    <Info label="Source">{l.source}</Info>
                    {(l.visit as { source?: string } | undefined)?.source && <Info label="Came from">{(l.visit as { source: string; channel: string }).source} · {(l.visit as { channel: string }).channel}</Info>}
                    {(l.visit as { landing?: string } | undefined)?.landing && <Info label="First page">{(l.visit as { landing: string }).landing}</Info>}
                    <Info label="Received">{fmt(l.createdAt)}</Info>
                  </dl>
                  {l.need && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">{addons ? `Add-ons (${addons.length})` : "What they need"}</p>
                      {addons ? <div className="flex flex-wrap gap-1.5">{addons.map((a) => <span key={a} className="text-xs font-medium bg-blue-50 text-blue-800 rounded-full px-2.5 py-1">{a}</span>)}</div> : <p className="text-sm text-gray-800 whitespace-pre-line">{l.need}</p>}
                    </div>
                  )}
                </section>
                {defs.length > 0 && (
                  <section className="bg-white rounded-xl border border-gray-200 p-4">
                    <div className="flex items-center justify-between mb-3"><h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Details</h3><ManageFields entity="lead" /></div>
                    <CustomFieldInputs defs={defs} values={cv} onChange={setCv} />
                    {cvErr && <p className="text-xs text-red-600 mt-2">{cvErr}</p>}
                    <button onClick={async () => { setCvErr(""); const r = await fetch(`/api/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ custom: cv }) }); if (r.ok) onChange(); else setCvErr((await r.json().catch(() => ({}))).error || "Could not save"); }} className="mt-3 text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-lg">Save details</button>
                  </section>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="text-xs bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700">WhatsApp</a>
                  <a href={`tel:+91${l.phone}`} className="text-xs bg-[#2B70E4] text-white px-4 py-2 rounded-lg font-bold hover:bg-[#1d5cc7]">Call {l.phone}</a>
                  <button onClick={async () => { if (confirm(`Delete ${l.name}?`)) { await fetch(`/api/leads/${l.id}`, { method: "DELETE" }); onChange(); } }} className="text-xs text-red-600 px-3 py-2 rounded-lg font-bold hover:bg-red-50 ml-auto">Delete lead</button>
                </div>
              </div>
              <section className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-4 flex flex-col">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">Notes {l.notes.length > 0 && <span className="text-gray-300">· {l.notes.length}</span>}</h3>
                <ul className="space-y-2 mb-3 flex-1">
                  {l.notes.length === 0 && <li className="text-xs text-gray-400">No notes yet. Add what you discussed.</li>}
                  {l.notes.map((n) => <li key={n.at} className="text-sm text-gray-800 bg-gray-50 rounded-lg px-3 py-2"><span className="block text-[11px] text-gray-400 mb-0.5">{fmt(n.at)}</span>{n.text}</li>)}
                </ul>
                <form onSubmit={async (e) => { e.preventDefault(); if (note.trim()) { await patch({ note }); setNote(""); } }} className="flex gap-2">
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" className={inputCls} />
                  <button className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-4 rounded-lg">Add</button>
                </form>
              </section>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

export default function LeadsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [adding, setAdding] = useState(false);
  const [month, setMonth] = useState("all");
  const defs = useFieldDefs("lead");
  const [cf, setCf] = useState<Record<string, string>>({});

  const load = async () => { const r = await fetch("/api/leads"); const d = await r.json().catch(() => ({})); if (r.ok) { setLeads(d.leads); setError(""); } else setError(d.error || "Could not load leads"); setLoading(false); };
  useEffect(() => { load(); }, []);

  // Month options are built from today's date, so "This month" and "Last month" roll over by themselves.
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const label = (k: string) => new Date(`${k}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
  const nowD = new Date();
  const thisKey = key(nowD);
  const lastKey = key(new Date(nowD.getFullYear(), nowD.getMonth() - 1, 1));
  const olderKeys = useMemo(() => Array.from(new Set(leads.map((l) => key(new Date(l.createdAt))))).filter((k) => k !== thisKey && k !== lastKey).sort().reverse(), [leads, thisKey, lastKey]);
  const inMonth = useMemo(() => leads.filter((l) => month === "all" || key(new Date(l.createdAt)) === (month === "this" ? thisKey : month === "last" ? lastKey : month)), [leads, month, thisKey, lastKey]);
  const monthCount = (k: string) => leads.filter((l) => key(new Date(l.createdAt)) === k).length;

  const shown = useMemo(() => inMonth.filter((l) => (status === "all" || l.status === status) && Object.entries(cf).every(([k, v]) => !v || (l.custom as FieldValues | undefined)?.[k] === v) && (!search || `${l.name} ${l.phone} ${l.plan} ${l.city}`.toLowerCase().includes(search.toLowerCase()))), [inMonth, search, status, cf]);
  const today = new Date().toDateString();
  const count = (st: string) => inMonth.filter((l) => l.status === st).length;
  const periodLabel = month === "all" ? "all time" : month === "this" ? label(thisKey) : month === "last" ? label(lastKey) : label(month);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {adding && <AddLead onClose={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} />}
      <PageHeader action={<button onClick={() => setAdding(true)} className="text-[11px] font-bold text-white uppercase tracking-wider bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-[5px]">+ New Lead</button>} />
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 md:px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div><h1 className="text-2xl font-bold text-gray-900">Leads</h1><p className="text-sm text-gray-500 mt-0.5">Enquiries from the website booking form, and leads you add yourself</p></div>
          <button onClick={load} className="text-xs font-bold text-gray-600 border border-gray-300 px-3 py-1.5 rounded-lg hover:bg-gray-100">↻ Refresh</button>
        </div>
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 text-sm text-red-700"><b className="text-red-800">Leads could not be loaded.</b> {error}</div>}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          <StatCard label="Total leads" value={inMonth.length} sub={periodLabel} color="text-blue-600" />
          <StatCard label="Today" value={leads.filter((l) => new Date(l.createdAt).toDateString() === today).length} sub="new enquiries today" color="text-indigo-600" />
          <StatCard label="New" value={count("new")} sub={`not contacted · ${periodLabel}`} color="text-orange-500" />
          <StatCard label="Booked" value={count("booked")} sub={`converted · ${periodLabel}`} color="text-emerald-600" />
        </div>
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 mb-4 flex flex-wrap gap-3 items-center">
          <div className="flex gap-1 bg-gray-100 p-1 rounded-lg flex-wrap">
            {([["all", "All time", leads.length], ["this", `This month`, monthCount(thisKey)], ["last", `Last month`, monthCount(lastKey)]] as [string, string, number][]).map(([v, l, n]) => (
              <button key={v} onClick={() => setMonth(v)} title={v === "this" ? label(thisKey) : v === "last" ? label(lastKey) : undefined} className={`text-xs font-semibold px-3 py-1.5 rounded-md ${month === v ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>{l} <span className="text-gray-400 font-normal">{n}</span></button>
            ))}
          </div>
          {olderKeys.length > 0 && (
            <Select value={olderKeys.includes(month) ? month : ""} onChange={(e) => e.target.value && setMonth(e.target.value)}>
              <option value="">Earlier months…</option>
              {olderKeys.map((k) => <option key={k} value={k}>{label(k)} ({monthCount(k)})</option>)}
            </Select>
          )}
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by name, phone, plan…" className={`${inputCls} flex-1 min-w-[200px] !w-auto`} />
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </Select>
          {defs.filter((d) => d.type === "dropdown").map((d) => (
            <Select key={d.key} value={cf[d.key] || ""} onChange={(e) => setCf({ ...cf, [d.key]: e.target.value })}>
              <option value="">{d.label}: all</option>
              {d.options?.map((o) => <option key={o} value={o}>{o}</option>)}
            </Select>
          ))}
        </div>
        {loading ? <div className="bg-white rounded-xl border border-gray-200 p-16 text-center text-sm text-gray-500">Loading…</div>
          : shown.length === 0 ? <div className="bg-white rounded-xl border border-gray-200 p-16 text-center"><p className="text-4xl mb-3">🔍</p><p className="font-semibold text-gray-700">No leads found</p><p className="text-sm text-gray-400 mt-1">New enquiries from the website appear here.</p></div>
          : (
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-left">
              <thead><tr className="bg-gray-50 border-b border-gray-200">{["Lead", "Mobile", "Plan", "Source", "Status", "Received", ""].map((h) => <th key={h} className="px-4 py-2.5 text-xs font-bold text-gray-500 uppercase tracking-wide whitespace-nowrap">{h}</th>)}</tr></thead>
              <tbody>{shown.map((l) => <Row key={l.id} l={l} defs={defs} onChange={load} />)}</tbody>
            </table></div></div>
          )}
      </main>
    </div>
  );
}
