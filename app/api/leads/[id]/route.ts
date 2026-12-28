import { NextResponse } from "next/server";
import { store } from "@/lib/store";
import { STATUSES, type Lead } from "@/lib/leads";
import { getFields, cleanValues } from "@/lib/fields";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const lead = (await store.get("leads", id)) as unknown as Lead | null;
  if (!lead) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  if (body.status) { if (!STATUSES.includes(body.status)) return NextResponse.json({ error: "Bad status" }, { status: 422 }); lead.status = body.status; }
  if (typeof body.note === "string" && body.note.trim()) lead.notes = [...lead.notes, { at: new Date().toISOString(), text: body.note.trim().slice(0, 1000) }];
  if (body.custom !== undefined) {
    const c = cleanValues(await getFields().catch(() => []), "lead", body.custom);
    if (c.error) return NextResponse.json({ error: c.error }, { status: 422 });
    lead.custom = c.values;
  }
  lead.updatedAt = new Date().toISOString();
  await store.put("leads", lead as never);
  return NextResponse.json({ lead });
}

export async function DELETE(_: Request, { params }: Ctx) {
  await store.remove("leads", (await params).id);
  return NextResponse.json({ ok: true });
}
