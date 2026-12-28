import { NextResponse } from "next/server";
import { store, dbError } from "@/lib/store";
import { getFields, parseDefs } from "@/lib/fields";

export async function GET() {
  try { return NextResponse.json({ fields: await getFields() }); }
  catch (e) { return NextResponse.json({ error: dbError(e) }, { status: 503 }); }
}

export async function PUT(req: Request) {
  const { fields, error } = parseDefs((await req.json().catch(() => ({}))).fields);
  if (!fields) return NextResponse.json({ error }, { status: 422 });
  await store.put("fields", { id: "main", fields } as never);
  return NextResponse.json({ fields });
}
