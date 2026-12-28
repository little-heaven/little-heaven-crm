import { NextResponse } from "next/server";
import { getCatalogue } from "@/lib/catalogue";
import { dbError } from "@/lib/store";

export async function GET() {
  try {
    const c = await getCatalogue();
    return NextResponse.json({ services: c.services });
  } catch (e) {
    return NextResponse.json({ error: dbError(e) }, { status: 503 });
  }
}
