import bcrypt from "bcryptjs";
import { ADMIN_ROLES, createTokenPair, invalidCredentials, safeEqual } from "@/lib/server/auth";
import { col, newId } from "@/lib/server/db";
import { handle, HttpError, json, readJson, text } from "@/lib/server/http";

// Username + password sign-in (no authenticator code). The username is the
// deployment-configured ADMIN_LOGIN_EMAIL, matched case-insensitively.
export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const username = text(body, "email", { min: 1, max: 255, required: true })!.trim().toLowerCase();
  const password = text(body, "password", { min: 1, max: 72, required: true })!;
  const deviceId = text(body, "device_id", { min: 3, max: 255, required: true })!;
  const configured = (process.env.ADMIN_LOGIN_EMAIL ?? "").trim().toLowerCase();
  const hash = process.env.ADMIN_PASSWORD_HASH;
  if (!configured || !hash) throw new HttpError(503, "Admin authentication is not configured");
  const nameOk = safeEqual(username, configured);
  const passwordOk = await bcrypt.compare(password, hash).catch(() => false);
  if (!nameOk || !passwordOk) throw invalidCredentials();
  const users = await col("users");
  let user = await users.findOne({ email: configured });
  if (!user) {
    const now = new Date();
    const doc = { _id: newId(), phone_number: process.env.ADMIN_LOGIN_PHONE ?? "+919000000900", email: configured, role: "system_admin",
      is_active: true, mfa_enabled: true, preferred_language: "en", archived_at: null, created_at: now, updated_at: now };
    await users.insertOne(doc as never);
    user = doc as never;
  }
  if (!user!.is_active || user!.archived_at || !ADMIN_ROLES.includes(user!.role)) throw invalidCredentials();
  return json(await createTokenPair({ id: user!._id as unknown as string, role: user!.role }, deviceId, "admin-web"));
});
