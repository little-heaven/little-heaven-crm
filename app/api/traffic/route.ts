import { NextResponse } from "next/server";
import { store, dbError } from "@/lib/store";
import { summarize, recentVisits, istDate, addDays, type Group } from "@/lib/analytics";

const isDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);

export async function GET(req: Request) {
  try {
    const q = new URL(req.url).searchParams;
    const today = istDate(new Date());
    let to = isDate(q.get("to")) ? (q.get("to") as string) : today;
    let from = isDate(q.get("from")) ? (q.get("from") as string) : addDays(to, -29);
    if (from > to) [from, to] = [to, from];
    if (to > today) to = today;
    const span = Math.round((new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / 86400e3) + 1;
    if (span > 800) from = addDays(to, -799);
    const g = q.get("group");
    const group: Group = g === "day" || g === "week" || g === "month" ? g : span > 120 ? "month" : span > 45 ? "week" : "day";
    const leads = (await store.list("leads")) as unknown as { createdAt: string; visit?: { source?: string; channel?: string; landing?: string } }[];
    const data = await summarize({ from, to, group, filter: { source: q.get("source") || undefined, channel: q.get("channel") || undefined }, leads });
    const recent = q.get("recent") === "0" ? [] : await recentVisits(25);
    return NextResponse.json({ ...data, recent });
  } catch (e) {
    return NextResponse.json({ error: dbError(e) }, { status: 503 });
  }
}
