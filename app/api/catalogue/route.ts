import { NextResponse } from "next/server";
import { getCatalogue } from "@/lib/catalogue";

export async function GET() {
  const c = await getCatalogue();
  return NextResponse.json({ services: c.services });
}
