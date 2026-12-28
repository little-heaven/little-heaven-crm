import { NextResponse } from "next/server";
import { getCatalogue, saveCatalogue, normalizeService, readiness } from "@/lib/catalogue";
import { getFields, cleanValues } from "@/lib/fields";

export async function POST(req: Request) {
  const c = await getCatalogue();
  const body = await req.json().catch(() => ({}));
  const { service, error } = normalizeService(body);
  if (!service) return NextResponse.json({ error }, { status: 422 });
  const cv = cleanValues(await getFields().catch(() => []), "plan", body.custom);
  if (cv.error) return NextResponse.json({ error: cv.error }, { status: 422 });
  if (Object.keys(cv.values).length) service.custom = cv.values;
  if (c.services.some((s) => s.slug === service.slug)) return NextResponse.json({ error: "A plan or service with this name already exists" }, { status: 409 });
  c.services.push(service);
  await saveCatalogue(c);
  return NextResponse.json({ service, missing: readiness(service).missing.map((m) => m.label), switchedOff: service.enabled === false }, { status: 201 });
}
