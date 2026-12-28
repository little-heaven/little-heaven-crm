import { NextResponse } from "next/server";
import { getCatalogue, saveCatalogue, normalizeService } from "@/lib/catalogue";

export async function POST(req: Request) {
  const c = await getCatalogue();
  const { service, error } = normalizeService(await req.json().catch(() => ({})));
  if (!service) return NextResponse.json({ error }, { status: 422 });
  if (c.services.some((s) => s.slug === service.slug)) return NextResponse.json({ error: "A plan or service with this name already exists" }, { status: 409 });
  c.services.push(service);
  await saveCatalogue(c);
  return NextResponse.json({ service }, { status: 201 });
}
