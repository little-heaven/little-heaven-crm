import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { parseLead, type Lead } from "@/lib/leads";

export async function GET() {
  const leads = ((await store.list("leads")) as unknown as Lead[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ leads });
}

export async function POST(req: Request) {
  const { lead, error } = parseLead(await req.json().catch(() => ({})), "Added manually");
  if (!lead) return NextResponse.json({ error }, { status: 422 });
  const now = new Date().toISOString();
  const doc: Lead = { ...lead, id: crypto.randomUUID(), status: "new", notes: [], createdAt: now, updatedAt: now };
  await store.put("leads", doc as never);
  return NextResponse.json({ lead: doc }, { status: 201 });
}
