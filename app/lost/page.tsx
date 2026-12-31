"use client";
import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Select, inputCls } from "@/components/ui";
import { STATUSES, GROUPS, TYPES, groupOf, typeOf, hasAddons, type Lead } from "@/lib/leads";

// Leads marked "lost". Nothing is ever deleted: a lost lead stays here with its notes, and can be reopened.
type Visit = { source?: string; channel?: string };
const ist = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const add = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const PRESETS: [string, () => [string, string]][] = [
  ["All time", () => ["", ""]],
  ["Last 7 days", () => [add(ist(), -6), ist()]],
  ["Last 30 days", () => [add(ist(), -29), ist()]],
  ["This month", () => [ist().slice(0, 8) + "01", ist()]],
  ["Last month", () => { const first = ist().slice(0, 8) + "01"; const end = add(first, -1); return [end.slice(0, 8) + "01", end]; }],
];
const day = (iso: string) => ist(new Date(iso));
const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function LostPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preset, setPreset] = useState("All time");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [by, setBy] = useState<"updatedAt" | "createdAt">("updatedAt");
  const [search, setSearch] = useState("");
  const [area, setArea] = useState("all");
  const [grp, setGrp] = useState("all");
  const [typ, setTyp] = useState("all");
  const [chan, setChan] = useState("all");
  const [plan, setPlan] = useState("all");
  const [open, setOpen] = useState<string | null>(null);

  const load = async () => { const r = await fetch("/api/leads"); const d = await r.json().catch(() => ({})); if (r.ok) { setLeads(d.leads); setError(""); } else setError(d.error || "Could not load leads"); setLoading(false); };
  useEffect(() => { load(); }, []);

  const lost = useMemo(() => leads.filter((l) => l.status === "lost"), [leads]);
  const areaOf = (l: Lead) => (l.area as string) || "Not given";
  const chanOf = (l: Lead) => (l.visit as Visit | undefined)?.channel || "Not recorded";
  const srcOf = (l: Lead) => (l.visit as Visit | undefined)?.source || "Not recorded";
  const planOf = (l: Lead) => l.plan || "Not given";
  const uniq = (f: (l: Lead) => string) => Array.from(new Set(lost.map(f))).sort();

  const rows = useMemo(() => lost.filter((l) => {
    const d = day(l[by] as string);
    const q = search.toLowerCase();
    return (!from || d >= from) && (!to || d <= to) && (area === "all" || areaOf(l) === area) && (grp === "all" || groupOf(l) === grp)
      && (typ === "all" || (typ === "With add-ons" ? hasAddons(l) : typeOf(l) === typ)) && (chan === "all" || chanOf(l) === chan) && (plan === "all" || planOf(l) === plan)
      && (!q || `${l.name} ${l.phone} ${l.plan} ${l.city} ${l.area || ""} ${l.need} ${l.notes.map((n) => n.text).join(" ")}`.toLowerCase().includes(q));
  }).sort((a, b) => ((a[by] as string) < (b[by] as string) ? 1 : -1)), [lost, from, to, by, search, area, grp, typ, chan, plan]);

  function pick(label: string) { setPreset(label); const [a, b] = PRESETS.find((p) => p[0] === label)![1](); setFrom(a); setTo(b); }
  async function setStatus(l: Lead, status: string) { await fetch(`/api/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }) }); load(); }
  async function addNote(l: Lead, note: string) { if (!note.trim()) return; await fetch(`/api/leads/${l.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ note }) }); load(); }
  function csv() {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = ["Received,Marked lost,Name,Phone,Area,City,Plan,Care group,Type,Source,Last note", ...rows.map((l) => [day(l.createdAt), day(l.updatedAt), l.name, l.phone, l.area, l.city, l.plan, groupOf(l), typeOf(l), srcOf(l), l.notes.at(-1)?.text].map(esc).join(","))];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = `lost-leads-${ist()}.csv`; a.click();
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <PageHeader />
      <main className="flex-1 max-w-[1600px] mx-auto w-full px-4 md:px-6 py-6">
        <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
          <div><h1 className="text-2xl font-bold text-gray-900">Lost leads</h1><p className="text-sm text-gray-500 mt-0.5">Leads marked lost. They are never deleted, so you can follow up later or reopen them.</p></div>
          <button onClick={csv} disabled={!rows.length} className="text-xs font-bold text-gray-600 border border-gray-300 px-3 py-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-50">Download CSV</button>
        </div>
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 text-sm text-red-700">{error}</div>}

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 mb-4 space-y-3">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-lg">
              {PRESETS.map(([l]) => <button key={l} onClick={() => pick(l)} className={`text-xs font-semibold px-3 py-1.5 rounded-md ${preset === l ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>{l}</button>)}
            </div>
            <Select value={by} onChange={(e) => setBy(e.target.value as "updatedAt" | "createdAt")}><option value="updatedAt">Date marked lost</option><option value="createdAt">Date received</option></Select>
            <label className="text-xs font-semibold text-gray-500 flex items-center gap-2">From <input type="date" className={`${inputCls} !w-auto`} value={from} onChange={(e) => { setFrom(e.target.value); setPreset("Custom"); }} /></label>
            <label className="text-xs font-semibold text-gray-500 flex items-center gap-2">To <input type="date" className={`${inputCls} !w-auto`} value={to} onChange={(e) => { setTo(e.target.value); setPreset("Custom"); }} /></label>
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, plan, notes…" className={`${inputCls} flex-1 min-w-[220px] !w-auto`} />
            <Select value={grp} onChange={(e) => setGrp(e.target.value)}><option value="all">All care groups</option>{GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}</Select>
            <Select value={typ} onChange={(e) => setTyp(e.target.value)}><option value="all">All types</option>{TYPES.map((t) => <option key={t} value={t}>{t === "Package" ? "Care packages" : t}</option>)}<option value="With add-ons">Has add-ons</option></Select>
            <Select value={area} onChange={(e) => setArea(e.target.value)}><option value="all">All areas</option>{uniq(areaOf).map((a) => <option key={a} value={a}>{a}</option>)}</Select>
            <Select value={chan} onChange={(e) => setChan(e.target.value)}><option value="all">All sources</option>{uniq(chanOf).map((a) => <option key={a} value={a}>{a}</option>)}</Select>
            <Select value={plan} onChange={(e) => setPlan(e.target.value)}><option value="all">All plans</option>{uniq(planOf).map((a) => <option key={a} value={a}>{a}</option>)}</Select>
          </div>
        </div>

        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">{rows.length} lost lead{rows.length === 1 ? "" : "s"}{rows.length !== lost.length ? ` of ${lost.length}` : ""}</p>
        {loading ? <div className="bg-white rounded-xl border border-gray-200 p-16 text-center text-sm text-gray-500">Loading…</div>
          : rows.length === 0 ? <div className="bg-white rounded-xl border border-gray-200 p-16 text-center"><p className="font-semibold text-gray-700">No lost leads{lost.length ? " match these filters" : " yet"}</p><p className="text-sm text-gray-400 mt-1">Set a lead&apos;s status to Lost on the Leads page and it appears here.</p></div>
          : (
            <div className="space-y-2">
              {rows.map((l) => {
                const wa = `https://wa.me/91${l.phone}?text=${encodeURIComponent(`Hi ${l.name.split(" ")[0]}, this is Little Heaven. We would love to help${l.plan ? ` with ${l.plan}` : ""} whenever you are ready.`)}`;
                const isOpen = open === l.id;
                return (
                  <div key={l.id} className="bg-white rounded-xl border border-gray-200 shadow-sm">
                    <div className="p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                      <button onClick={() => setOpen(isOpen ? null : l.id)} className="text-left min-w-[200px] flex-1">
                        <p className="font-bold text-gray-900">{l.name}</p>
                        <p className="text-xs text-gray-500">{l.phone}{l.area ? ` · ${l.area}` : l.city ? ` · ${l.city}` : ""}</p>
                      </button>
                      <div className="text-sm text-gray-700 min-w-[200px] flex-1"><p className="truncate">{l.plan || "—"}</p><p className="text-xs text-gray-400">{groupOf(l)} · {typeOf(l) === "Package" ? "Care package" : typeOf(l)}{hasAddons(l) ? " + add-ons" : ""}</p></div>
                      <div className="text-xs text-gray-500 min-w-[130px]"><p>Received {fmt(l.createdAt)}</p><p>Lost {fmt(l.updatedAt)} · {srcOf(l)}</p></div>
                      <div className="flex items-center gap-2 ml-auto">
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-white bg-green-600 hover:bg-green-700 px-3 py-2 rounded-lg">WhatsApp</a>
                        <a href={`tel:${l.phone}`} className="text-xs font-bold text-white bg-[#2B70E4] hover:bg-[#1d5cc7] px-3 py-2 rounded-lg">Call</a>
                        <Select value="" onChange={(e) => e.target.value && setStatus(l, e.target.value)}><option value="">Reopen as…</option>{STATUSES.filter((s) => s !== "lost").map((s) => <option key={s} value={s}>{cap(s)}</option>)}</Select>
                      </div>
                    </div>
                    {isOpen && (
                      <div className="border-t border-gray-100 p-4 grid md:grid-cols-2 gap-4 text-sm">
                        <div className="space-y-1.5">
                          {l.need && <p><span className="text-xs font-bold text-gray-400 uppercase">Services</span><br />{l.need}</p>}
                          {l.startDate && <p><span className="text-xs font-bold text-gray-400 uppercase">Wanted to start</span><br />{fmt(l.startDate)}</p>}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-400 uppercase mb-1">Notes</p>
                          {l.notes.length === 0 ? <p className="text-gray-400 text-xs mb-2">No notes. Add why it was lost, so the team knows.</p>
                            : <ul className="space-y-1 mb-2">{[...l.notes].reverse().map((n, i) => <li key={i} className="text-gray-700"><span className="text-xs text-gray-400">{fmt(n.at)} </span>{n.text}</li>)}</ul>}
                          <form onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget.elements.namedItem("note") as HTMLInputElement; addNote(l, f.value); f.value = ""; }} className="flex gap-2">
                            <input name="note" placeholder="Add a note, e.g. reason it was lost" className={inputCls} />
                            <button className="text-xs font-bold text-white bg-[#142D52] px-3 rounded-lg">Add</button>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
      </main>
    </div>
  );
}
