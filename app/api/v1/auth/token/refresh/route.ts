import { createTokenPair, hashRefreshToken, invalidCredentials, type Role } from "@/lib/server/auth";
import { transaction } from "@/lib/server/db";
import { handle, json, readJson, text } from "@/lib/server/http";

export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const refresh = text(body, "refresh_token", { min: 1, max: 512, required: true })!;
  const deviceId = text(body, "device_id", { min: 1, max: 255, required: true })!;
  let failed = false;
  const result = await transaction(async run => {
    const session = (await run<{ id: string; user_id: string; device_id: string; device_label: string | null; revoked_at: string | null; expired: boolean }>(
      `SELECT id, user_id, device_id, device_label, revoked_at, expires_at <= now() AS expired
         FROM sessions WHERE refresh_token_hash = $1 FOR UPDATE`, [hashRefreshToken(refresh)]))[0];
    if (!session) { failed = true; return null; }
    if (session.revoked_at) { // replay of a rotated token: revoke every live session of this user
      await run("UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL", [session.user_id]);
      await run("UPDATE push_devices SET is_active = false WHERE user_id = $1", [session.user_id]);
      failed = true; return null;
    }
    const user = (await run<{ id: string; role: Role; is_active: boolean; archived_at: string | null }>(
      "SELECT id, role::text AS role, is_active, archived_at FROM users WHERE id = $1", [session.user_id]))[0];
    if (session.device_id !== deviceId || session.expired || !user || !user.is_active || user.archived_at) {
      await run("UPDATE sessions SET revoked_at = now() WHERE id = $1", [session.id]);
      await run("UPDATE push_devices SET is_active = false WHERE session_id = $1", [session.id]);
      failed = true; return null;
    }
    await run("UPDATE sessions SET revoked_at = now() WHERE id = $1", [session.id]);
    const tokens = await createTokenPair(run, user, session.device_id, session.device_label, session.id);
    const rotated = (await run<{ id: string }>("SELECT id FROM sessions WHERE refresh_token_hash = $1", [hashRefreshToken(tokens.refresh_token)]))[0];
    await run("UPDATE push_devices SET session_id = $1 WHERE session_id = $2", [rotated.id, session.id]);
    return tokens;
  });
  // Revocations must commit before the error is returned.
  if (failed || !result) throw invalidCredentials();
  return json(result);
});
