// Visit log. Every page view on the website is one document in its own database (ANALYTICS_DB, default
// "little_heaven_analytics", collection "visits"), kept apart from the leads and plans.
// MongoDB when MONGODB_URI is set, otherwise a local file (development only).
import { promises as fs } from "fs";
import path from "path";
import { mongo } from "./store";

export type Visit = {
  id: string; ts: string; date: string; week: string; month: string; hour: number;
  path: string; title: string; vid: string; sid: string; landing: boolean; returning: boolean;
  source: string; channel: string; refHost: string; utmSource: string; utmMedium: string; utmCampaign: string;
  country: string; region: string; city: string; device: string; browser: string; os: string; lang: string;
};

const useMongo = () => !!process.env.MONGODB_URI;
const dbName = () => process.env.ANALYTICS_DB || "little_heaven_analytics";
let indexed = false;
const col = async () => {
  const c = (await mongo()).db(dbName()).collection<Visit>("visits");
  if (!indexed) { indexed = true; c.createIndex({ date: 1 }).catch(() => {}); c.createIndex({ vid: 1 }).catch(() => {}); c.createIndex({ sid: 1 }).catch(() => {}); }
  return c;
};
const FILE = () => path.join(process.cwd(), ".data", "visits.json");
const readFile = async (): Promise<Visit[]> => { try { return JSON.parse(await fs.readFile(FILE(), "utf8")); } catch { return []; } };

// India time, because the team reads its numbers in IST.
export const istDate = (d: Date) => new Date(d.getTime() + 5.5 * 3600e3).toISOString().slice(0, 10);
export const addDays = (date: string, n: number) => { const d = new Date(`${date}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const weekStart = (date: string) => { const d = new Date(`${date}T00:00:00Z`); return addDays(date, -((d.getUTCDay() + 6) % 7)); }; // Monday

export async function addVisit(v: Visit) {
  if (useMongo()) { await (await col()).insertOne({ ...v } as never); return; }
  const all = await readFile();
  all.push(v);
  await fs.mkdir(path.dirname(FILE()), { recursive: true });
  await fs.writeFile(FILE(), JSON.stringify(all.slice(-50000)));
}

async function visitsBetween(from: string, to: string): Promise<Visit[]> {
  if (useMongo()) return (await (await col()).find({ date: { $gte: from, $lte: to } }, { projection: { _id: 0 } }).limit(300000).toArray()) as unknown as Visit[];
  return (await readFile()).filter((v) => v.date >= from && v.date <= to);
}
export async function recentVisits(n: number): Promise<Visit[]> {
  if (useMongo()) return (await (await col()).find({}, { projection: { _id: 0 } }).sort({ ts: -1 }).limit(n).toArray()) as unknown as Visit[];
  return (await readFile()).slice(-n).reverse();
}

type Count = { name: string; pageviews: number; sessions: number; visitors: number; leads: number };
export type Group = "day" | "week" | "month";
export type Filter = { source?: string; channel?: string };

const bucketKey = (date: string, g: Group) => (g === "day" ? date : g === "week" ? weekStart(date) : date.slice(0, 7));
const bucketLabel = (k: string, g: Group) => {
  if (g === "month") return new Date(`${k}-01T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
  const d = new Date(`${k}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
  return g === "week" ? `Week of ${d}` : d;
};

function totals(rows: Visit[], leads: number) {
  const sessions = new Set(rows.map((r) => r.sid)), visitors = new Set(rows.map((r) => r.vid));
  const newV = new Set(rows.filter((r) => !r.returning).map((r) => r.vid));
  return { pageviews: rows.length, sessions: sessions.size, visitors: visitors.size, newVisitors: newV.size, leads, conversion: sessions.size ? Math.round((leads / sessions.size) * 1000) / 10 : 0 };
}

// Group rows by a key. Sessions and visitors are counted once per group.
function tally(rows: Visit[], key: (r: Visit) => string, leadBy: Map<string, number>, limit = 12): Count[] {
  const m = new Map<string, { pv: number; s: Set<string>; v: Set<string> }>();
  for (const r of rows) {
    const k = key(r) || "(not set)";
    const e = m.get(k) || { pv: 0, s: new Set(), v: new Set() };
    e.pv++; e.s.add(r.sid); e.v.add(r.vid); m.set(k, e);
  }
  return [...m].map(([name, e]) => ({ name, pageviews: e.pv, sessions: e.s.size, visitors: e.v.size, leads: leadBy.get(name) || 0 })).sort((a, b) => b.pageviews - a.pageviews).slice(0, limit);
}

type LeadRow = { createdAt: string; visit?: { source?: string; channel?: string; landing?: string } };

export async function summarize(opts: { from: string; to: string; group: Group; filter: Filter; leads: LeadRow[] }) {
  const { from, to, group, filter } = opts;
  const days = Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400e3) + 1;
  const prevTo = addDays(from, -1), prevFrom = addDays(from, -days);
  const keep = (r: Visit) => (!filter.source || r.source === filter.source) && (!filter.channel || r.channel === filter.channel);
  const [cur, prev] = await Promise.all([visitsBetween(from, to), visitsBetween(prevFrom, prevTo)]);
  const rows = cur.filter(keep), prevRows = prev.filter(keep);

  const leadIn = (a: string, b: string) => opts.leads.filter((l) => { const d = istDate(new Date(l.createdAt)); return d >= a && d <= b && (!filter.source || l.visit?.source === filter.source) && (!filter.channel || l.visit?.channel === filter.channel); });
  const curLeads = leadIn(from, to), prevLeads = leadIn(prevFrom, prevTo);
  const bySource = new Map<string, number>(), byChannel = new Map<string, number>(), byLanding = new Map<string, number>();
  for (const l of curLeads) {
    const s = l.visit?.source || "Direct / unknown", c = l.visit?.channel || "Direct";
    bySource.set(s, (bySource.get(s) || 0) + 1); byChannel.set(c, (byChannel.get(c) || 0) + 1);
    if (l.visit?.landing) byLanding.set(l.visit.landing, (byLanding.get(l.visit.landing) || 0) + 1);
  }

  // Time series: every bucket in the range appears, even with no visits.
  const series = new Map<string, { pv: number; s: Set<string>; v: Set<string>; leads: number }>();
  for (let d = from; d <= to; d = addDays(d, 1)) { const k = bucketKey(d, group); if (!series.has(k)) series.set(k, { pv: 0, s: new Set(), v: new Set(), leads: 0 }); }
  for (const r of rows) { const e = series.get(bucketKey(r.date, group)); if (e) { e.pv++; e.s.add(r.sid); e.v.add(r.vid); } }
  for (const l of curLeads) { const e = series.get(bucketKey(istDate(new Date(l.createdAt)), group)); if (e) e.leads++; }

  const hours = Array.from({ length: 24 }, (_, h) => ({ hour: h, pageviews: rows.filter((r) => r.hour === h).length }));
  const landings = rows.filter((r) => r.landing);
  const ai = tally(rows.filter((r) => r.channel === "AI assistant"), (r) => r.source, bySource);

  return {
    range: { from, to, days, prevFrom, prevTo }, group,
    totals: totals(rows, curLeads.length), previous: totals(prevRows, prevLeads.length),
    series: [...series].map(([key, e]) => ({ key, label: bucketLabel(key, group), pageviews: e.pv, sessions: e.s.size, visitors: e.v.size, leads: e.leads })),
    channels: tally(rows, (r) => r.channel, byChannel, 10),
    sources: tally(rows, (r) => r.source, bySource, 15),
    ai,
    aiTotal: rows.filter((r) => r.channel === "AI assistant").length,
    topPages: tally(rows, (r) => r.path, new Map(), 15),
    landingPages: tally(landings, (r) => r.path, byLanding, 12),
    referrers: tally(rows.filter((r) => r.refHost), (r) => r.refHost, new Map(), 10),
    campaigns: tally(rows.filter((r) => r.utmCampaign), (r) => r.utmCampaign, new Map(), 10),
    cities: tally(rows, (r) => [r.city, r.region].filter(Boolean).join(", ") || r.country, new Map(), 10),
    countries: tally(rows, (r) => r.country, new Map(), 8),
    devices: tally(rows, (r) => r.device, new Map(), 5),
    browsers: tally(rows, (r) => r.browser, new Map(), 6),
    systems: tally(rows, (r) => r.os, new Map(), 6),
    hours,
    filterOptions: { sources: [...new Set(cur.map((r) => r.source))].sort(), channels: [...new Set(cur.map((r) => r.channel))].sort() },
  };
}
