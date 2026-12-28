import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";

export const COOKIE = "lh_session";
const secret = () => new TextEncoder().encode(process.env.SECRET_KEY || "dev-only-secret-change-me-dev-only-secret");

export async function signSession(username: string) {
  return new SignJWT({ u: username }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("7d").sign(secret());
}
export async function verifySession(token?: string): Promise<string | null> {
  if (!token) return null;
  try { return String((await jwtVerify(token, secret())).payload.u); } catch { return null; }
}
export async function checkLogin(username: string, password: string) {
  const user = process.env.ADMIN_USERNAME || "admin";
  // Tolerate a hash pasted with "\$" escapes or wrapped in quotes (common when copying from .env files into Vercel).
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim().replace(/^["']|["']$/g, "").replace(/\\\$/g, "$");
  if (!hash) { console.warn("[auth] ADMIN_PASSWORD_HASH is not set"); return process.env.NODE_ENV !== "production" && username === user && password === "admin"; } // dev default only
  return username === user && (await bcrypt.compare(password, hash));
}
