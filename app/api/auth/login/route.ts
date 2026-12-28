import { NextResponse } from "next/server";
import { checkLogin, signSession, COOKIE } from "@/lib/auth";

export async function POST(req: Request) {
  const { username = "", password = "" } = await req.json().catch(() => ({}));
  if (!(await checkLogin(String(username).trim(), String(password)))) return NextResponse.json({ error: "Wrong username or password" }, { status: 401 });
  const res = NextResponse.json({ ok: true, user: { username } });
  res.cookies.set(COOKIE, await signSession(String(username)), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 7 * 86400 });
  return res;
}
