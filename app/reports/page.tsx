"use client";
import { useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Select, StatCard, inputCls } from "@/components/ui";
import { STATUSES, groupOf, typeOf, type Lead } from "@/lib/leads";

// Lead numbers: totals, conversion and breakdowns, filtered by period, status, area, source and plan.
// The Leads tab is for working leads one by one; this page is for the numbers.
type Visit = { source?: string; channel?: string };
const ist = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const add = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const PRESETS: [string, () => [string, string]][] = [
  ["All time", () => ["", ""]],
  ["Today", () => [ist(), ist()]],
  ["Last 7 days", () => [add(ist(), -6), ist()]],
  ["Last 30 days", () => [add(ist(), -29), ist()]],
  ["This month", () => [ist().slice(0, 8) + "01", ist()]],
  ["Last month", () => { const first = ist().slice(0, 8) + "01"; const end = add(first, -1); return [end.slice(0, 8) + "01", end]; }],
  ["This year", () => [ist().slice(0, 5) + "01-01", ist()]],
];
const dayOf = (iso: string) => ist(new Date(iso));
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function Breakdown({ title, rows, total }: { title: string; rows: [string, number][]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <section className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
      <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3">{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-gray-400">No data</p> : (
        <ul className="space-y-2.5">
          {rows.slice(0, 10).map(([name, n]) => (
            <li key={name}>
              <div className="flex justify-between text-sm"><span className="text-gray-800 truncate pr-3">{name}</span><span className="font-semibold text-gray-900 tabular-nums">{n} <span className="text-gray-400 font-normal">{total ? Math.round((n / total) * 100) : 0}%</span></span></div>
              <div className="h-1.5 rounded-full bg-gray-100 mt-1"><div className="h-1.5 rounded-full bg-[#2B70E4]" style={{ width: `${(n / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ReportsPage() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preset, setPreset] = useState("All time");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("all");
  const [area, setArea] = useState("all");
  const [channel, setChannel] = useState("all");
  const [plan, setPlan] = useState("all");

  useEffect(() => { (async () => { const r = await fetch("/api/leads"); const d = await r.json().catch(() => ({})); if (r.ok) setLeads(d.leads); else setError(d.error || "Could not load leads"); setLoading(false); })(); }, []);

  const areaOf = (l: Lead) => (l.area as string) || "Not given";
  const chanOf = (l: Lead) => ((l.visit as Visit | undefined)?.channel) || "Not recorded";
  const srcOf = (l: Lead) => ((l.visit as Visit | undefined)?.source) || "Not recorded";
  const planOf = (l: Lead) => l.plan || "Not given";
  const uniq = (f: (l: Lead) => string) => Array.from(new Set(leads.map(f))).sort();

  const rows = useMemo(() => leads.filter((l) => {
    const d = dayOf(l.createdAt);
    return (!from || d >= from) && (!to || d <= to) && (status === "all" || l.status === status) && (area === "all" || areaOf(l) === area) && (channel === "all" || chanOf(l) === channel) && (plan === "all" || planOf(l) === plan);
  }), [leads, from, to, status, area, channel, plan]);

  const tally = (f: (l: Lead) => string): [string, number][] => { const m = new Map<string, number>(); rows.forEach((l) => m.set(f(l), (m.get(f(l)) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); };
  const n = (st: string) => rows.filter((l) => l.status === st).length;
  const todayN = rows.filter((l) => dayOf(l.createdAt) === ist()).length;
  const booked = n("booked");
  const conv = rows.length ? Math.round((booked / rows.length) * 1000) / 10 : 0;
  const byMonth = tally((l) => dayOf(l.createdAt).slice(0, 7)).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, v]) => [new Date(`${k}-01T00:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" }), v] as [string, number]);

  function pick(label: string) { setPreset(label); const [a, b] = PRESETS.find((p) => p[0] === label)![1](); setFrom(a); setTo(b); }
  function csv() {
    const head = ["Received", "Name", "Phone", "City", "Area", "Plan", "Care group", "Status", "Source", "Channel", "Start date"];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [head.join(","), ...rows.map((l) => [dayOf(l.createdAt), l.name, l.phone, l.city, l.area, l.plan, l.mode, l.status, srcOf(l), chanOf(l), l.startDate].map(esc).join(","))];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })); a.download = `leads-report-${ist()}.csv`; a.click();
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <PageHeader />
      <main className="flex-1 max-w-[1600px] mx-auto w-full px-4 md:px-6 py-6">
        <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
          <div><h1 className="text-2xl font-bold text-gray-900">Reports</h1><p className="text-sm text-gray-500 mt-0.5">Lead numbers and where they come from. Open Leads to work on each lead.</p></div>
          <button onClick={csv} disabled={!rows.length} className="text-xs font-bold text-gray-600 border border-gray-300 px-3 py-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-50">Download CSV</button>
        </div>
        {error && <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-5 text-sm text-red-700">{error}</div>}

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 mb-5 space-y-3">
          <div className="flex flex-wrap gap-1 bg-gray-100 p-1 rounded-lg w-fit">
            {PRESETS.map(([l]) => <button key={l} onClick={() => pick(l)} className={`text-xs font-semibold px-3 py-1.5 rounded-md ${preset === l ? "bg-white shadow text-gray-900" : "text-gray-500 hover:text-gray-700"}`}>{l}</button>)}
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-xs font-semibold text-gray-500 flex items-center gap-2">From <input type="date" className={`${inputCls} !w-auto`} value={from} onChange={(e) => { setFrom(e.target.value); setPreset("Custom"); }} /></label>
            <label className="text-xs font-semibold text-gray-500 flex items-center gap-2">To <input type="date" className={`${inputCls} !w-auto`} value={to} onChange={(e) => { setTo(e.target.value); setPreset("Custom"); }} /></label>
            <Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</Select>
            <Select value={area} onChange={(e) => setArea(e.target.value)}><option value="all">All areas</option>{uniq(areaOf).map((a) => <option key={a} value={a}>{a}</option>)}</Select>
            <Select value={channel} onChange={(e) => setChannel(e.target.value)}><option value="all">All sources</option>{uniq(chanOf).map((a) => <option key={a} value={a}>{a}</option>)}</Select>
            <Select value={plan} onChange={(e) => setPlan(e.target.value)}><option value="all">All plans</option>{uniq(planOf).map((a) => <option key={a} value={a}>{a}</option>)}</Select>
          </div>
        </div>

        {loading ? <div className="bg-white rounded-xl border border-gray-200 p-16 text-center text-sm text-gray-500">Loading…</div> : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-5">
              <StatCard label="Total leads" value={rows.length} sub={preset === "Custom" ? "custom range" : preset.toLowerCase()} color="text-blue-600" />
              <StatCard label="Today" value={todayN} sub="new enquiries today" color="text-indigo-600" />
              <StatCard label="New" value={n("new")} sub="not contacted" color="text-orange-500" />
              <StatCard label="In progress" value={n("contacted") + n("qualified")} sub="contacted or qualified" color="text-amber-600" />
              <StatCard label="Booked" value={booked} sub="converted" color="text-emerald-600" />
              <StatCard label="Conversion" value={`${conv}%`} sub={`${n("lost")} lost`} color="text-gray-800" />
            </div>
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
              <Breakdown title="By status" rows={tally((l) => cap(l.status))} total={rows.length} />
              <Breakdown title="By area" rows={tally(areaOf)} total={rows.length} />
              <Breakdown title="By source" rows={tally(chanOf)} total={rows.length} />
              <Breakdown title="By plan" rows={tally(planOf)} total={rows.length} />
              <Breakdown title="By care group" rows={tally(groupOf)} total={rows.length} />
              <Breakdown title="By type" rows={tally(typeOf)} total={rows.length} />
              <Breakdown title="By month" rows={byMonth} total={rows.length} />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
