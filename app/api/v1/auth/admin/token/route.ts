import bcrypt from "bcryptjs";
import { ADMIN_ROLES, createTokenPair, invalidCredentials, safeEqual, type Role } from "@/lib/server/auth";
import { transaction } from "@/lib/server/db";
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
  const tokens = await transaction(async run => {
    let user = (await run<{ id: string; role: Role; is_active: boolean; archived_at: string | null }>(
      "SELECT id, role::text AS role, is_active, archived_at FROM users WHERE email = $1", [configured]))[0];
    if (!user) {
      user = (await run<{ id: string; role: Role; is_active: boolean; archived_at: string | null }>(
        `INSERT INTO users (id, phone_number, email, role, is_active, mfa_enabled, preferred_language)
         VALUES (gen_random_uuid(), $1, $2, 'SYSTEM_ADMIN', true, true, 'en')
         RETURNING id, role::text AS role, is_active, archived_at`,
        [process.env.ADMIN_LOGIN_PHONE ?? "+919000000900", configured]))[0];
    }
    if (!user.is_active || user.archived_at || !ADMIN_ROLES.includes(user.role)) throw invalidCredentials();
    return createTokenPair(run, user, deviceId, "admin-web");
  });
  return json(tokens);
});
