// Public lead capture: the website posts the finished booking form here, then sends the visitor on to WhatsApp.
import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseLead, type Lead } from "@/lib/leads";
import { classify } from "@/lib/sources";

const allowed = () => (process.env.LEAD_ALLOWED_ORIGINS || "https://littleheaven.in,https://www.littleheaven.in,http://localhost:3000").split(",").map((s) => s.trim());
const cors = (req: Request) => {
  const o = req.headers.get("origin") || "";
  return { "Access-Control-Allow-Origin": allowed().includes(o) ? o : allowed()[0], "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" };
};

export async function OPTIONS(req: Request) { return new NextResponse(null, { status: 204, headers: cors(req) }); }

export async function POST(req: Request) {
  const headers = cors(req);
  const origin = req.headers.get("origin");
  if (origin && !allowed().includes(origin)) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid request" }, { status: 400, headers });
  if (body.website) return NextResponse.json({ ok: true }, { headers }); // honeypot: bots fill hidden fields

  const { lead, error } = parseLead(body, "Website");
  if (!lead) return NextResponse.json({ error }, { status: 422, headers });

  // Where the visitor came from, sent by the website's tracker: stored on the lead so the CRM can show it.
  const v = (body.visit && typeof body.visit === "object" ? body.visit : {}) as Record<string, unknown>;
  const clip = (x: unknown, n: number) => String(x ?? "").slice(0, n);
  const o = classify(clip(v.referrer, 500), { source: clip(v.utmSource, 80), medium: clip(v.utmMedium, 80), campaign: clip(v.utmCampaign, 120) }, clip(v.landing, 200));
  const visit = v.landing || v.referrer || v.utmSource ? { source: o.source, channel: o.channel, landing: clip(v.landing, 200).split(/[?#]/)[0], page: clip(v.page, 200).split(/[?#]/)[0], vid: clip(v.vid, 64), campaign: clip(v.utmCampaign, 120) } : undefined;

  // Same number within 10 minutes = same enquiry: update instead of duplicating.
  const now = new Date();
  const recent = ((await store.list("leads")) as unknown as Lead[]).find((l) => l.phone === lead.phone && now.getTime() - new Date(l.createdAt).getTime() < 10 * 60000);
  if (recent) {
    await store.put("leads", { ...recent, ...lead, ...(visit && !recent.visit ? { visit } : {}), updatedAt: now.toISOString() } as never);
    return NextResponse.json({ ok: true, id: recent.id, duplicate: true }, { headers });
  }
  const doc: Lead = { ...lead, ...(visit ? { visit } : {}), id: crypto.randomUUID(), status: "new", notes: [], createdAt: now.toISOString(), updatedAt: now.toISOString() };
  await store.put("leads", doc as never);
  return NextResponse.json({ ok: true, id: doc.id }, { status: 201, headers });
}
