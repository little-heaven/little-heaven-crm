"use client";
import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { STATUS_STYLE, inputCls, Field, Select } from "@/components/ui";
import { STATUSES, BLR_AREAS, GROUPS, TYPES, groupOf, typeOf, hasAddons, type Lead } from "@/lib/leads";
import CustomFieldInputs, { ManageFields, useFieldDefs } from "@/components/CustomFields";
import type { FieldDef, FieldValues } from "@/lib/fieldTypes";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

function AddLead({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [f, setF] = useState({ name: "", phone: "", city: "Bengaluru", area: "", areaOther: "", plan: "", need: "", age: "" });
  const defs = useFieldDefs("lead");
  const [custom, setCustom] = useState<FieldValues>({});
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    const r = await fetch("/api/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, area: f.area === "other" ? f.areaOther : f.area, custom }) });
    if (r.ok) { onDone(); return; }
    setErr((await r.json().catch(() => ({}))).error || "Could not save"); setBusy(false);
  }
  return (
    <div className="fixed inset-0 bg-black/40 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="bg-white rounded-xl shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <h2 className="text-lg font-bold text-gray-900">Add a lead</h2>
        <Field label="Name"><input className={inputCls} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required autoFocus /></Field>
        <Field label="Mobile"><input className={inputCls} inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required /></Field>
        <div className="grid grid-cols-1 gap-3">
          <Field label="Area">
            <select className={inputCls} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>
              <option value="">Choose area</option>
              {BLR_AREAS.map((n) => <option key={n} value={n}>{n}</option>)}
              <option value="other">Other (type it)</option>
            </select>
          </Field>
        </div>
        {f.area === "other" && <Field label="Area not listed"><input className={inputCls} value={f.areaOther} onChange={(e) => setF({ ...f, areaOther: e.target.value })} placeholder="Type the area or locality" /></Field>}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Plan"><input className={inputCls} value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} /></Field>
        </div>
        <Field label="Services"><textarea className={inputCls} rows={2} value={f.need} onChange={(e) => setF({ ...f, need: e.target.value })} placeholder="e.g. Baby Massage, Night Nanny Support" /></Field>
        <Field label="Baby / child's age (optional)"><input className={inputCls} value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })} placeholder="e.g. 3 months" /></Field>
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

type Visit = { source?: string; channel?: string; landing?: string; page?: string; campaign?: string };
const visitOf = (l: Lead) => (l.visit as Visit | undefined) || undefined;
const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

// One row in the left list.
function ListItem({ l, active, onPick }: { l: Lead; active: boolean; onPick: () => void }) {
  const v = visitOf(l);
  return (
    <button onClick={onPick} className={`w-full text-left px-4 py-3 border-b border-gray-100 border-l-4 transition-colors ${active ? "bg-blue-50/70 border-l-[#2B70E4]" : "border-l-transparent hover:bg-gray-50"}`}>
      <div className="flex items-center gap-2">
        <span className={`w-2 h-2 rounded-full flex-none ${DOT[l.status]}`} />
        <span className="text-sm font-semibold text-gray-900 truncate">{l.name}</span>
        <span className="ml-auto text-[11px] text-gray-400 whitespace-nowrap">{ago(l.createdAt)}</span>
      </div>
      <p className="text-xs text-gray-500 mt-0.5 truncate pl-4">{l.plan || "General enquiry"}</p>
      <p className="text-[11px] text-gray-400 mt-0.5 truncate pl-4">{l.phone}{l.area ? ` · ${l.area}` : l.city ? ` · ${l.city}` : ""}{v?.source ? ` · via ${v.source}` : ""}</p>
    </button>
  );
}

// Everything about one client, in the right panel.
function Detail({ l, all, defs, onChange, onBack, onPick }: { l: Lead; all: Lead[]; defs: FieldDef[]; onChange: () => void; onBack: () => void; onPick: (id: string) => void }) {
  const [note, setNote] = useState("");
  const [cv, setCv] = useState<FieldValues>((l.custom as FieldValues) || {});
  const [cvErr, setCvErr] = useState("");
  const patch = async (body: object) => { await fetch(`/api/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); onChange(); };
  const first = l.name.split(" ")[0];
  const wa = `https://wa.me/91${l.phone}?text=${encodeURIComponent(`Hi ${first}, this is Little Heaven. Thanks for your enquiry${l.plan ? ` about ${l.plan}` : ""}. How can we help?`)}`;
  const addons = /^(Services|Add-ons):/i.test(l.need) ? l.need.replace(/^(Services|Add-ons):/i, "").split(",").map((x) => x.trim()).filter(Boolean) : null;
  const v = visitOf(l);
  const others = all.filter((x) => x.phone === l.phone && x.id !== l.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const card = "bg-white rounded-xl border border-gray-200 p-4";
  const h3 = "text-xs font-bold text-gray-500 uppercase tracking-wide mb-3";
  return (
    <div className="space-y-4">
      <button onClick={onBack} className="lg:hidden text-xs font-bold text-[#2B70E4]">← All leads</button>

      <section className={card}>
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold text-gray-900 truncate">{l.name}</h2>
            <p className="text-sm text-gray-500 mt-0.5">{l.phone}{l.area ? ` · ${l.area}` : ""} · received {fmt(l.createdAt)}</p>
          </div>
          <Select value={l.status} onChange={(e) => patch({ status: e.target.value })} className={`!text-xs !font-bold uppercase !rounded-full ${STATUS_STYLE[l.status]}`}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-2 mt-4">
          <a href={wa} target="_blank" rel="noopener noreferrer" className="text-xs bg-green-600 text-white px-4 py-2 rounded-lg font-bold hover:bg-green-700">WhatsApp</a>
          <a href={`tel:+91${l.phone}`} className="text-xs bg-[#2B70E4] text-white px-4 py-2 rounded-lg font-bold hover:bg-[#1d5cc7]">Call {l.phone}</a>
        </div>
      </section>

      <div className="grid xl:grid-cols-2 gap-4">
        <section className={card}>
          <h3 className={h3}>Enquiry</h3>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <Info label="Plan">{l.plan || "—"}</Info>
            {l.mode && <Info label="Care group">{l.mode}</Info>}
            {l.startDate && <Info label="Wants to start">{prettyDate(l.startDate)}</Info>}
            <Info label="Form">{l.source}</Info>
            <Info label="Area">{l.area || "—"}</Info>
            {l.age && <Info label="Baby / child's age">{l.age}</Info>}
            <Info label="Last updated">{fmt(l.updatedAt)}</Info>
          </dl>
          {l.need && (
            <div className="mt-4 pt-3 border-t border-gray-100">
              <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wide mb-1.5">{addons ? `Services (${addons.length})` : "Services"}</p>
              {addons ? <div className="flex flex-wrap gap-1.5">{addons.map((a) => <span key={a} className="text-xs font-medium bg-blue-50 text-blue-800 rounded-full px-2.5 py-1">{a}</span>)}</div> : <p className="text-sm text-gray-800 whitespace-pre-line">{l.need}</p>}
            </div>
          )}
        </section>

        <section className={card}>
          <h3 className={h3}>How they found you</h3>
          {v?.source || v?.landing ? (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
              <Info label="Came from">{v.source || "Direct"}</Info>
              <Info label="Channel">{v.channel || "—"}</Info>
              <Info label="First page">{v.landing || "—"}</Info>
              <Info label="Enquired on">{v.page || "—"}</Info>
              {v.campaign && <Info label="Campaign">{v.campaign}</Info>}
            </dl>
          ) : <p className="text-sm text-gray-400">Not recorded. Leads sent from the website after tracking went live show where they came from.</p>}
        </section>
      </div>

      {defs.length > 0 && (
        <section className={card}>
          <div className="flex items-center justify-between mb-3"><h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">Details</h3><ManageFields entity="lead" /></div>
          <div className="grid sm:grid-cols-2 gap-x-4"><CustomFieldInputs defs={defs} values={cv} onChange={setCv} /></div>
          {cvErr && <p className="text-xs text-red-600 mt-2">{cvErr}</p>}
          <button onClick={async () => { setCvErr(""); const r = await fetch(`/api/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ custom: cv }) }); if (r.ok) onChange(); else setCvErr((await r.json().catch(() => ({}))).error || "Could not save"); }} className="mt-3 text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-lg">Save details</button>
        </section>
      )}

      <section className={card}>
        <h3 className={h3}>Notes {l.notes.length > 0 && <span className="text-gray-300">· {l.notes.length}</span>}</h3>
        <form onSubmit={async (e) => { e.preventDefault(); if (note.trim()) { await patch({ note }); setNote(""); } }} className="flex gap-2 mb-3">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note about this client…" className={inputCls} />
          <button className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-4 rounded-lg">Add</button>
        </form>
        <ul className="space-y-2">
          {l.notes.length === 0 && <li className="text-xs text-gray-400">No notes yet. Add what you discussed.</li>}
          {[...l.notes].reverse().map((n) => <li key={n.at} className="text-sm text-gray-800 bg-gray-50 rounded-lg px-3 py-2"><span className="block text-[11px] text-gray-400 mb-0.5">{fmt(n.at)}</span>{n.text}</li>)}
        </ul>
      </section>

      {others.length > 0 && (
        <section className={card}>
          <h3 className={h3}>Other enquiries from this number · {others.length}</h3>
          <ul className="divide-y divide-gray-100">
            {others.map((o) => (
              <li key={o.id}><button onClick={() => onPick(o.id)} className="w-full flex items-center gap-3 py-2 text-left hover:bg-gray-50 rounded">
                <span className={`w-2 h-2 rounded-full flex-none ${DOT[o.status]}`} /><span className="text-sm text-gray-900 truncate">{o.plan || "General enquiry"}</span><span className="ml-auto text-xs text-gray-400 whitespace-nowrap">{fmt(o.createdAt)}</span>
              </button></li>
            ))}
          </ul>
        </section>
      )}
    </div>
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
  const [sel, setSel] = useState<string | null>(null);
  const [grp, setGrp] = useState("all");
  const [typ, setTyp] = useState("all");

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

  const shown = useMemo(() => inMonth.filter((l) => (status === "all" || l.status === status) && (grp === "all" || groupOf(l) === grp) && (typ === "all" || (typ === "With add-ons" ? hasAddons(l) : typeOf(l) === typ)) && Object.entries(cf).every(([k, v]) => !v || (l.custom as FieldValues | undefined)?.[k] === v) && (!search || `${l.name} ${l.phone} ${l.plan} ${l.city} ${l.area || ""}`.toLowerCase().includes(search.toLowerCase()))), [inMonth, search, status, cf, grp, typ]);
  const grpCount = (g: string) => inMonth.filter((l) => (status === "all" || l.status === status) && (g === "all" || groupOf(l) === g)).length;
  useEffect(() => { if (!sel && shown.length && typeof window !== "undefined" && window.innerWidth >= 1024) setSel(shown[0].id); }, [shown, sel]);
  const selected = shown.find((l) => l.id === sel) || null;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {adding && <AddLead onClose={() => setAdding(false)} onDone={() => { setAdding(false); load(); }} />}
      <PageHeader action={<button onClick={() => setAdding(true)} className="text-[11px] font-bold text-white uppercase tracking-wider bg-[#2B70E4] hover:bg-[#1d5cc7] px-3.5 py-2 rounded-[5px]">+ New Lead</button>} />
      <main className="flex-1 max-w-[1600px] mx-auto w-full px-4 md:px-6 py-6">
        <div className="flex items-center justify-between mb-6">
          <div><h1 className="text-2xl font-bold text-gray-900">Leads</h1><p className="text-sm text-gray-500 mt-0.5">Every enquiry and the client's full details. Numbers and filters are in Reports</p></div>
          <button onClick={load} className="text-xs font-bold text-gray-600 border border-gray-300 px-3 py-1.5 rounded-lg hover:bg-gray-100">↻ Refresh</button>
        </div>
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 text-sm text-red-700"><b className="text-red-800">Leads could not be loaded.</b> {error}</div>}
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
          : shown.length === 0 ? <div className="bg-white rounded-xl border border-gray-200 p-16 text-center"><p className="font-semibold text-gray-700">No leads found</p><p className="text-sm text-gray-400 mt-1">New enquiries from the website appear here.</p></div>
          : (
            <div className="grid lg:grid-cols-[380px_minmax(0,1fr)] gap-4 items-start">
              <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden lg:sticky lg:top-[72px] ${selected ? "hidden lg:block" : ""}`}>
                <div className="px-3 pt-3 pb-2 border-b border-gray-200 bg-gray-50 space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {([["all", "All"], ...GROUPS.map((g) => [g, g])] as [string, string][]).map(([v, l]) => (
                      <button key={v} onClick={() => setGrp(v)} className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${grp === v ? "bg-[#142D52] text-white border-[#142D52]" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>{l} <span className={grp === v ? "text-blue-200" : "text-gray-400"}>{grpCount(v)}</span></button>
                    ))}
                  </div>
                  <Select value={typ} onChange={(e) => setTyp(e.target.value)}>
                    <option value="all">All types</option>
                    {TYPES.map((t) => <option key={t} value={t}>{t === "Package" ? "Care packages" : t}</option>)}
                    <option value="With add-ons">Has services selected</option>
                  </Select>
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{shown.length} lead{shown.length === 1 ? "" : "s"}</p>
                </div>
                <div className="lg:max-h-[calc(100vh-150px)] overflow-y-auto">
                  {shown.map((l) => <ListItem key={l.id} l={l} active={l.id === sel} onPick={() => setSel(l.id)} />)}
                </div>
              </div>
              <div className={selected ? "" : "hidden lg:block"}>
                {selected ? <Detail key={selected.id} l={selected} all={leads} defs={defs} onChange={load} onBack={() => setSel(null)} onPick={setSel} />
                  : <div className="bg-white rounded-xl border border-gray-200 p-16 text-center text-sm text-gray-400">Select a lead to see their details</div>}
              </div>
            </div>
          )}
      </main>
    </div>
  );
}
