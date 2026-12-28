import { NextResponse } from "next/server";
import { getCatalogue, saveCatalogue, normalizeService } from "@/lib/catalogue";

type Ctx = { params: Promise<{ slug: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { slug } = await params;
  const c = await getCatalogue();
  const i = c.services.findIndex((s) => s.slug === slug);
  if (i < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { service, error } = normalizeService(await req.json().catch(() => ({})), c.services[i]);
  if (!service) return NextResponse.json({ error }, { status: 422 });
  c.services[i] = service;
  await saveCatalogue(c);
  return NextResponse.json({ service });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const { slug } = await params;
  const c = await getCatalogue();
  c.services = c.services.filter((s) => s.slug !== slug);
  await saveCatalogue(c);
  return NextResponse.json({ ok: true });
}
