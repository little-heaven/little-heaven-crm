// Public lead capture: the website posts the finished booking form here, then sends the visitor on to WhatsApp.
import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseLead, type Lead } from "@/lib/leads";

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

  // Same number within 10 minutes = same enquiry: update instead of duplicating.
  const now = new Date();
  const recent = ((await store.list("leads")) as unknown as Lead[]).find((l) => l.phone === lead.phone && now.getTime() - new Date(l.createdAt).getTime() < 10 * 60000);
  if (recent) {
    await store.put("leads", { ...recent, ...lead, updatedAt: now.toISOString() } as never);
    return NextResponse.json({ ok: true, id: recent.id, duplicate: true }, { headers });
  }
  const doc: Lead = { ...lead, id: crypto.randomUUID(), status: "new", notes: [], createdAt: now.toISOString(), updatedAt: now.toISOString() };
  await store.put("leads", doc as never);
  return NextResponse.json({ ok: true, id: doc.id }, { status: 201, headers });
}
