"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import PageHeader from "@/components/PageHeader";
import { Select, inputCls } from "@/components/ui";

type Count = { name: string; pageviews: number; sessions: number; visitors: number; leads: number };
type Tot = { pageviews: number; sessions: number; visitors: number; newVisitors: number; leads: number; conversion: number };
type Recent = { ts: string; path: string; source: string; channel: string; city: string; country: string; device: string };
type Data = {
  range: { from: string; to: string; days: number }; group: "day" | "week" | "month"; totals: Tot; previous: Tot;
  series: { key: string; label: string; pageviews: number; sessions: number; visitors: number; leads: number }[];
  channels: Count[]; sources: Count[]; ai: Count[]; aiTotal: number; topPages: Count[]; landingPages: Count[]; referrers: Count[]; campaigns: Count[];
  cities: Count[]; countries: Count[]; devices: Count[]; browsers: Count[]; systems: Count[]; hours: { hour: number; pageviews: number }[];
  filterOptions: { sources: string[]; channels: string[] }; recent: Recent[]; error?: string;
};

const ist = (d = new Date()) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
const add = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const PRESETS: [string, () => [string, string]][] = [
  ["Today", () => [ist(), ist()]],
  ["Yesterday", () => [add(ist(), -1), add(ist(), -1)]],
  ["Last 7 days", () => [add(ist(), -6), ist()]],
  ["Last 30 days", () => [add(ist(), -29), ist()]],
  ["Last 90 days", () => [add(ist(), -89), ist()]],
  ["This month", () => [ist().slice(0, 8) + "01", ist()]],
  ["Last month", () => { const first = ist().slice(0, 8) + "01"; const end = add(first, -1); return [end.slice(0, 8) + "01", end]; }],
  ["This year", () => [ist().slice(0, 5) + "01-01", ist()]],
];
const CHANNEL_COLOR: Record<string, string> = { "AI assistant": "#7C3AED", "Organic search": "#2B70E4", Social: "#DB2777", Direct: "#64748B", Referral: "#0891B2", Email: "#D97706", Paid: "#DC2626", Campaign: "#059669", "Maps & business profile": "#16A34A" };
const colorOf = (c: string) => CHANNEL_COLOR[c] || "#94A3B8";

function Delta({ a, b }: { a: number; b: number }) {
  if (!b && !a) return <span className="text-gray-400">no change</span>;
  if (!b) return <span className="text-emerald-600 font-semibold">new</span>;
  const p = Math.round(((a - b) / b) * 100);
  return <span className={p >= 0 ? "text-emerald-600 font-semibold" : "text-red-600 font-semibold"}>{p >= 0 ? "▲" : "▼"} {Math.abs(p)}%</span>;
}
function Kpi({ label, value, prev, suffix = "" }: { label: string; value: number; prev: number; suffix?: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-3xl font-bold mt-1 text-gray-900">{value.toLocaleString("en-IN")}{suffix}</p>
      <p className="text-xs text-gray-500 mt-0.5"><Delta a={value} b={prev} /> vs previous period</p>
    </div>
  );
}
function Card({ title, hint, children, className = "" }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`bg-white rounded-xl border border-gray-200 shadow-sm ${className}`}>
      <div className="px-5 pt-4 pb-2"><h2 className="text-sm font-bold text-gray-900">{title}</h2>{hint && <p className="text-xs text-gray-500 mt-0.5">{hint}</p>}</div>
      <div className="px-5 pb-4">{children}</div>
    </section>
  );
}
// A ranked list with a bar behind each row.
function Rank({ rows, metric = "sessions", color = "#2B70E4", leads = false, empty = "No data yet" }: { rows: Count[]; metric?: "sessions" | "pageviews" | "visitors"; color?: string; leads?: boolean; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r[metric]));
  if (!rows.length) return <p className="text-sm text-gray-400 py-4 text-center">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.name} className="relative rounded-md overflow-hidden">
          <div className="absolute inset-y-0 left-0 opacity-15" style={{ width: `${(r[metric] / max) * 100}%`, background: color }} />
          <div className="relative flex items-center justify-between gap-3 px-2.5 py-1.5 text-sm">
            <span className="truncate text-gray-800" title={r.name}>{r.name}</span>
            <span className="flex items-center gap-3 flex-shrink-0 tabular-nums text-gray-600">
              {leads && <span className="text-xs text-blue-700 font-semibold">{r.leads ? `${r.leads} lead${r.leads > 1 ? "s" : ""}` : ""}</span>}
              <b className="text-gray-900">{r[metric].toLocaleString("en-IN")}</b>
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Chart({ series, mode }: { series: Data["series"]; mode: "pageviews" | "sessions" | "visitors" }) {
  const W = 900, H = 220, P = { l: 36, r: 8, t: 10, b: 28 };
  const max = Math.max(1, ...series.map((s) => s[mode]));
  const top = Math.max(4, Math.ceil(max / 4) * 4);
  const bw = (W - P.l - P.r) / Math.max(1, series.length);
  const every = Math.ceil(series.length / 10);
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Visits over time">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => { const y = P.t + (H - P.t - P.b) * (1 - f); return <g key={f}><line x1={P.l} x2={W - P.r} y1={y} y2={y} stroke="#EEF2F7" /><text x={P.l - 6} y={y + 4} textAnchor="end" fontSize="10" fill="#94A3B8">{Math.round(top * f)}</text></g>; })}
        {series.map((s, i) => {
          const h = ((H - P.t - P.b) * s[mode]) / top, x = P.l + i * bw + bw * 0.15, w = bw * 0.7;
          return (
            <g key={s.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={P.l + i * bw} y={P.t} width={bw} height={H - P.t - P.b} fill="transparent" />
              <rect x={x} y={H - P.b - h} width={Math.max(2, w)} height={h} rx={2} fill={hover === i ? "#1d5cc7" : "#2B70E4"} />
              {i % every === 0 && <text x={P.l + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#94A3B8">{s.label.replace("Week of ", "")}</text>}
            </g>
          );
        })}
      </svg>
      {hover !== null && series[hover] && (
        <div className="absolute top-1 right-2 bg-gray-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none">
          <p className="font-bold">{series[hover].label}</p>
          <p>{series[hover].pageviews} page views · {series[hover].sessions} visits · {series[hover].visitors} people</p>
          {series[hover].leads > 0 && <p className="text-blue-300">{series[hover].leads} lead{series[hover].leads > 1 ? "s" : ""}</p>}
        </div>
      )}
    </div>
  );
}

const ago = (iso: string) => { const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };

export default function TrafficPage() {
  const [preset, setPreset] = useState("Last 30 days");
  const [range, setRange] = useState<[string, string]>(PRESETS[3][1]());
  const [group, setGroup] = useState<"auto" | "day" | "week" | "month">("auto");
  const [channel, setChannel] = useState(""), [source, setSource] = useState("");
  const [mode, setMode] = useState<"pageviews" | "sessions" | "visitors">("sessions");
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true); setError("");
    const q = new URLSearchParams({ from: range[0], to: range[1] });
    if (group !== "auto") q.set("group", group);
    if (channel) q.set("channel", channel);
    if (source) q.set("source", source);
    try {
      const r = await fetch(`/api/traffic?${q}`); const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Could not load traffic");
      setData(d);
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }, [range, group, channel, source]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);

  const pick = (name: string) => { const p = PRESETS.find((x) => x[0] === name); if (p) { setPreset(name); setRange(p[1]()); } };
  const total = data?.totals;
  const peak = useMemo(() => (data ? data.hours.reduce((a, b) => (b.pageviews > a.pageviews ? b : a), data.hours[0]) : null), [data]);
  const exportCsv = () => {
    if (!data) return;
    const rows = [["Period", "Page views", "Visits", "People", "Leads"], ...data.series.map((s) => [s.label, s.pageviews, s.sessions, s.visitors, s.leads])];
    const blob = new Blob([rows.map((r) => r.join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `traffic-${range[0]}-to-${range[1]}.csv`; a.click();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <PageHeader />
      <main className="max-w-[1200px] mx-auto px-4 md:px-6 py-6 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Website traffic</h1>
            <p className="text-sm text-gray-500 mt-0.5">Who visits littleheaven.in, where they come from, and which visits turn into leads. Times are in IST.</p>
          </div>
          <button onClick={exportCsv} className="text-xs font-bold text-gray-600 border border-gray-300 px-3.5 py-2 rounded-lg hover:bg-gray-100 bg-white">Download CSV</button>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map(([n]) => <button key={n} onClick={() => pick(n)} className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${preset === n ? "bg-[#2B70E4] border-[#2B70E4] text-white" : "bg-white border-gray-200 text-gray-600 hover:border-gray-300"}`}>{n}</button>)}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="block"><span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">From</span><input type="date" className={inputCls} value={range[0]} max={range[1]} onChange={(e) => { setPreset("Custom"); setRange([e.target.value, range[1]]); }} /></label>
            <label className="block"><span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">To</span><input type="date" className={inputCls} value={range[1]} min={range[0]} max={ist()} onChange={(e) => { setPreset("Custom"); setRange([range[0], e.target.value]); }} /></label>
            <label className="block"><span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">Group by</span>
              <Select value={group} onChange={(e) => setGroup(e.target.value as typeof group)}><option value="auto">Auto</option><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></Select></label>
            <label className="block"><span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">Channel</span>
              <Select value={channel} onChange={(e) => { setChannel(e.target.value); setSource(""); }}><option value="">All channels</option>{data?.filterOptions.channels.map((c) => <option key={c}>{c}</option>)}</Select></label>
            <label className="block"><span className="block text-[11px] font-bold text-gray-500 uppercase tracking-wide mb-1">Source</span>
              <Select value={source} onChange={(e) => setSource(e.target.value)}><option value="">All sources</option>{data?.filterOptions.sources.map((c) => <option key={c}>{c}</option>)}</Select></label>
            {busy && <span className="text-xs text-gray-400 pb-2">Updating…</span>}
          </div>
        </div>

        {error && <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2">{error}</p>}
        {!data && !error && <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-sm text-gray-500">Loading…</div>}

        {data && total && (
          <>
            {total.pageviews === 0 && (
              <p className="text-sm text-blue-900 bg-blue-50 border border-blue-200 rounded-lg px-4 py-3">No visits in this period yet. Once the website tracker is live, visits appear here within seconds.</p>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <Kpi label="Page views" value={total.pageviews} prev={data.previous.pageviews} />
              <Kpi label="Visits" value={total.sessions} prev={data.previous.sessions} />
              <Kpi label="People" value={total.visitors} prev={data.previous.visitors} />
              <Kpi label="Leads" value={total.leads} prev={data.previous.leads} />
              <Kpi label="Visit to lead" value={total.conversion} prev={data.previous.conversion} suffix="%" />
            </div>
            <p className="text-xs text-gray-500 -mt-2">{data.range.from} to {data.range.to} ({data.range.days} day{data.range.days > 1 ? "s" : ""}), compared with the {data.range.days} days before. A visit is one session of browsing. People are counted once per browser.</p>

            <Card title={`Over time, by ${data.group}`} hint="Hover a bar for the numbers.">
              <div className="flex gap-1.5 mb-2">
                {([["sessions", "Visits"], ["pageviews", "Page views"], ["visitors", "People"]] as const).map(([k, l]) => <button key={k} onClick={() => setMode(k)} className={`text-xs font-bold px-3 py-1 rounded-lg border ${mode === k ? "bg-gray-900 border-gray-900 text-white" : "bg-white border-gray-200 text-gray-600"}`}>{l}</button>)}
              </div>
              <Chart series={data.series} mode={mode} />
            </Card>

            <div className="grid lg:grid-cols-2 gap-5">
              <Card title="Where visits come from" hint="Channels group the sources below.">
                <div className="flex h-3 rounded-full overflow-hidden mb-3 bg-gray-100">
                  {data.channels.map((c) => <div key={c.name} title={`${c.name}: ${c.sessions}`} style={{ width: `${(c.sessions / Math.max(1, total.sessions)) * 100}%`, background: colorOf(c.name) }} />)}
                </div>
                <ul className="space-y-1.5">
                  {data.channels.map((c) => (
                    <li key={c.name} className="flex items-center justify-between text-sm px-1">
                      <button onClick={() => { setChannel(c.name); setSource(""); }} className="flex items-center gap-2 text-gray-800 hover:underline"><span className="w-2.5 h-2.5 rounded-full" style={{ background: colorOf(c.name) }} />{c.name}</button>
                      <span className="tabular-nums text-gray-600"><b className="text-gray-900">{c.sessions}</b> · {Math.round((c.sessions / Math.max(1, total.sessions)) * 100)}%{c.leads > 0 && <span className="ml-2 text-xs text-blue-700 font-semibold">{c.leads} lead{c.leads > 1 ? "s" : ""}</span>}</span>
                    </li>
                  ))}
                  {!data.channels.length && <p className="text-sm text-gray-400 py-4 text-center">No data yet</p>}
                </ul>
              </Card>
              <Card title="AI assistants" hint="Visits that came from ChatGPT, Claude, Perplexity, Gemini, Copilot and others.">
                <p className="text-3xl font-bold text-violet-700 mb-2">{data.aiTotal.toLocaleString("en-IN")} <span className="text-sm font-semibold text-gray-500">page views from AI</span></p>
                <Rank rows={data.ai} color="#7C3AED" leads empty="No visits from AI assistants in this period. They show here when a visitor clicks a link in an AI answer." />
              </Card>
            </div>

            <div className="grid lg:grid-cols-2 gap-5">
              <Card title="Top sources" hint="Visits by site or tag, with leads they produced."><Rank rows={data.sources} leads /></Card>
              <Card title="Top pages" hint="Page views."><Rank rows={data.topPages} metric="pageviews" color="#0891B2" /></Card>
              <Card title="Landing pages" hint="The first page of a visit, and the leads from it."><Rank rows={data.landingPages} leads color="#059669" /></Card>
              <Card title="Referring websites"><Rank rows={data.referrers} color="#D97706" empty="No referring websites yet" /></Card>
              <Card title="Campaigns" hint="From utm_campaign tags on your links."><Rank rows={data.campaigns} color="#DB2777" empty="No tagged campaigns yet. See the tips below." /></Card>
              <Card title="Cities"><Rank rows={data.cities} color="#2B70E4" /></Card>
            </div>

            <div className="grid md:grid-cols-3 gap-5">
              <Card title="Devices"><Rank rows={data.devices} color="#64748B" /></Card>
              <Card title="Browsers"><Rank rows={data.browsers} color="#64748B" /></Card>
              <Card title="Systems"><Rank rows={data.systems} color="#64748B" /></Card>
            </div>

            <Card title="Busiest hours" hint={peak && peak.pageviews ? `Peak around ${peak.hour}:00 IST.` : "Page views by hour of day (IST)."}>
              <div className="flex items-end gap-1 h-24">
                {data.hours.map((h) => { const m = Math.max(1, ...data.hours.map((x) => x.pageviews)); return <div key={h.hour} className="flex-1 flex flex-col items-center justify-end h-full" title={`${h.hour}:00 · ${h.pageviews}`}><div className="w-full rounded-t bg-[#2B70E4]/80" style={{ height: `${(h.pageviews / m) * 100}%`, minHeight: h.pageviews ? 2 : 0 }} /><span className="text-[9px] text-gray-400 mt-1">{h.hour % 3 === 0 ? h.hour : ""}</span></div>; })}
              </div>
            </Card>

            <Card title="Latest visits" hint="Newest first. Refreshes every minute.">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-[11px] uppercase tracking-wide text-gray-400"><th className="py-1.5 pr-4">When</th><th className="pr-4">Page</th><th className="pr-4">From</th><th className="pr-4">Where</th><th>Device</th></tr></thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.recent.map((r, i) => (
                      <tr key={i}><td className="py-1.5 pr-4 text-gray-500 whitespace-nowrap">{ago(r.ts)}</td><td className="pr-4 text-gray-900 max-w-[260px] truncate">{r.path}</td><td className="pr-4 whitespace-nowrap"><span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: colorOf(r.channel) }} />{r.source}</span></td><td className="pr-4 text-gray-600 whitespace-nowrap">{r.city || r.country || "—"}</td><td className="text-gray-600">{r.device}</td></tr>
                    ))}
                    {!data.recent.length && <tr><td colSpan={5} className="py-6 text-center text-gray-400">No visits recorded yet</td></tr>}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card title="Tips to see more" className="bg-blue-50/40">
              <ul className="text-sm text-gray-700 space-y-1.5 list-disc pl-5">
                <li>Add <code className="bg-white px-1 rounded border">?utm_source=gbp&amp;utm_medium=profile</code> to the website link on your Google Business Profile, so its visits show as Google Business Profile.</li>
                <li>Tag Instagram, WhatsApp broadcasts and ads, for example <code className="bg-white px-1 rounded border">?utm_source=instagram&amp;utm_medium=social&amp;utm_campaign=newborn-offer</code>. Campaigns then appear above.</li>
                <li>Visits from ChatGPT and other AI assistants are detected by the site they come from. Many AI answers do not send a referrer, so those show as Direct.</li>
                <li>To keep your own visits out, open the website once with <code className="bg-white px-1 rounded border">?notrack=1</code> on each of your devices. Use <code className="bg-white px-1 rounded border">?notrack=0</code> to switch counting back on.</li>
              </ul>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}
