import { NextResponse } from "next/server";
import { getCatalogue, saveCatalogue, normalizeService, readiness } from "@/lib/catalogue";
import { getFields, cleanValues } from "@/lib/fields";

type Ctx = { params: Promise<{ slug: string }> };

export async function PUT(req: Request, { params }: Ctx) {
  const { slug } = await params;
  const c = await getCatalogue();
  const i = c.services.findIndex((s) => s.slug === slug);
  if (i < 0) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const { service, error } = normalizeService(body, c.services[i]);
  if (!service) return NextResponse.json({ error }, { status: 422 });
  if (body.custom !== undefined) {
    const cv = cleanValues(await getFields().catch(() => []), "plan", body.custom);
    if (cv.error) return NextResponse.json({ error: cv.error }, { status: 422 });
    service.custom = cv.values;
  }
  c.services[i] = service;
  await saveCatalogue(c);
  return NextResponse.json({ service, missing: readiness(service).missing.map((m) => m.label), switchedOff: body.enabled !== false && service.enabled === false });
}

// Turn a plan on or off for the website without touching anything else.
export async function PATCH(req: Request, { params }: Ctx) {
  const { slug } = await params;
  const { enabled } = await req.json().catch(() => ({}));
  if (typeof enabled !== "boolean") return NextResponse.json({ error: "enabled must be true or false" }, { status: 422 });
  const c = await getCatalogue();
  const s = c.services.find((x) => x.slug === slug);
  if (!s) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (enabled) {
    const r = readiness(s);
    if (!r.ready) return NextResponse.json({ error: `Add these details before enabling “${s.title}”: ${r.missing.map((m) => m.label).join(", ")}.`, missing: r.missing.map((m) => m.label) }, { status: 422 });
  }
  s.enabled = enabled;
  await saveCatalogue(c);
  return NextResponse.json({ service: s });
}

export async function DELETE(_: Request, { params }: Ctx) {
  const { slug } = await params;
  const c = await getCatalogue();
  c.services = c.services.filter((s) => s.slug !== slug);
  await saveCatalogue(c);
  return NextResponse.json({ ok: true });
}
