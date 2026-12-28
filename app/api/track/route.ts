// Public page-view beacon from the website. One call per page view, stored in the visits database.
import { NextResponse } from "next/server";
import { addVisit, istDate, weekStart, type Visit } from "@/lib/analytics";
import { classify, parseUA } from "@/lib/sources";

const allowed = () => (process.env.LEAD_ALLOWED_ORIGINS || "https://littleheaven.in,https://www.littleheaven.in,http://localhost:3000").split(",").map((s) => s.trim());
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": allowed().includes(o) ? o : allowed()[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" };
};
const clip = (v: unknown, n: number) => String(v ?? "").slice(0, n);
const dec = (v: string | null) => { try { return decodeURIComponent(v || ""); } catch { return v || ""; } };

export async function OPTIONS(req: Request) { return new NextResponse(null, { status: 204, headers: cors(req) }); }

export async function POST(req: Request) {
  const headers = cors(req);
  try {
    const origin = req.headers.get("origin");
    if (origin && !allowed().includes(origin)) return NextResponse.json({ ok: false }, { status: 403, headers });
    // The website sends text/plain (so no preflight is needed); the body is JSON.
    const b = JSON.parse((await req.text()) || "{}") as Record<string, unknown>;
    const p = clip(b.path, 300).split(/[?#]/)[0];
    if (!p.startsWith("/") || !clip(b.vid, 64) || !clip(b.sid, 64)) return NextResponse.json({ ok: false }, { headers });

    const ua = parseUA(req.headers.get("user-agent") || "");
    if (ua.bot) return NextResponse.json({ ok: true, skipped: "bot" }, { headers });

    const utm = { source: clip(b.utmSource, 80), medium: clip(b.utmMedium, 80), campaign: clip(b.utmCampaign, 120) };
    const o = classify(clip(b.referrer, 500), utm, p);
    const now = new Date();
    const date = istDate(now);
    const v: Visit = {
      id: crypto.randomUUID(), ts: now.toISOString(), date, week: weekStart(date), month: date.slice(0, 7), hour: new Date(now.getTime() + 5.5 * 3600e3).getUTCHours(),
      path: p, title: clip(b.title, 160), vid: clip(b.vid, 64), sid: clip(b.sid, 64), landing: b.landing === true, returning: b.returning === true,
      source: o.source, channel: o.channel, refHost: o.refHost, utmSource: utm.source, utmMedium: utm.medium, utmCampaign: utm.campaign,
      country: dec(req.headers.get("x-vercel-ip-country")), region: dec(req.headers.get("x-vercel-ip-country-region")), city: dec(req.headers.get("x-vercel-ip-city")),
      device: ua.device, browser: ua.browser, os: ua.os, lang: clip(b.lang, 20),
    };
    await addVisit(v);
    return NextResponse.json({ ok: true }, { headers });
  } catch {
    return NextResponse.json({ ok: false }, { headers }); // never break the website over a counter
  }
}
