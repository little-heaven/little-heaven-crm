import { jwtVerify } from "jose";
import { hashRefreshToken, invalidCredentials, safeEqual } from "@/lib/server/auth";
import { transaction } from "@/lib/server/db";
import { handle } from "@/lib/server/http";

export const POST = handle(async (request: Request) => {
  let body: { refresh_token?: unknown; device_id?: unknown } | null = null;
  try { body = await request.json(); } catch { body = null; }
  let denied = false;
  await transaction(async run => {
    let sessionId: string | undefined;
    if (body && typeof body.refresh_token === "string" && typeof body.device_id === "string") {
      const row = (await run<{ id: string; device_id: string }>(
        "SELECT id, device_id FROM sessions WHERE refresh_token_hash = $1 FOR UPDATE", [hashRefreshToken(body.refresh_token)]))[0];
      if (!row) return;
      if (!safeEqual(row.device_id, body.device_id)) { denied = true; return; }
      sessionId = row.id;
    } else {
      try {
        const token = (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";
        const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SECRET_KEY ?? ""), { algorithms: ["HS256"], requiredClaims: ["exp", "iat", "sub", "sid"] });
        if (payload.type !== "access") throw new Error("type");
        const row = (await run<{ id: string }>("SELECT id FROM sessions WHERE id = $1 AND user_id = $2 FOR UPDATE", [payload.sid, payload.sub]))[0];
        if (!row) { denied = true; return; }
        sessionId = row.id;
      } catch { denied = true; return; }
    }
    // Revoke this session and every session rotated from it.
    const family = await run<{ id: string }>(
      `WITH RECURSIVE fam AS (
         SELECT id, user_id, device_id FROM sessions WHERE id = $1
         UNION SELECT s.id, s.user_id, s.device_id FROM sessions s JOIN fam f ON s.rotated_from_session_id = f.id
          WHERE s.user_id = f.user_id AND s.device_id = f.device_id
       ) SELECT id FROM fam`, [sessionId]);
    const ids = family.map(row => row.id);
    await run("UPDATE sessions SET revoked_at = now() WHERE id = ANY($1::uuid[]) AND revoked_at IS NULL", [ids]);
    await run("UPDATE push_devices SET is_active = false WHERE session_id = ANY($1::uuid[])", [ids]);
  });
  if (denied) throw invalidCredentials();
  return new Response(null, { status: 204 });
});
