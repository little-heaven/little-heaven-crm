import { jwtVerify } from "jose";
import { hashRefreshToken, invalidCredentials, safeEqual } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { handle } from "@/lib/server/http";

export const POST = handle(async (request: Request) => {
  let body: { refresh_token?: unknown; device_id?: unknown } | null = null;
  try { body = await request.json(); } catch { body = null; }
  const sessions = await col("sessions");
  let root;
  if (body && typeof body.refresh_token === "string" && typeof body.device_id === "string") {
    root = await sessions.findOne({ refresh_token_hash: hashRefreshToken(body.refresh_token) });
    if (!root) return new Response(null, { status: 204 });
    if (!safeEqual(root.device_id, body.device_id)) throw invalidCredentials();
  } else {
    try {
      const token = (request.headers.get("authorization") ?? "").split(" ")[1] ?? "";
      const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SECRET_KEY ?? ""), { algorithms: ["HS256"], requiredClaims: ["exp", "iat", "sub", "sid"] });
      if (payload.type !== "access") throw new Error("type");
      root = await sessions.findOne({ _id: payload.sid, user_id: payload.sub } as never);
    } catch { throw invalidCredentials(); }
    if (!root) throw invalidCredentials();
  }
  // Revoke this session and every session rotated from it (same user and device).
  const family = [root._id as unknown as string];
  let frontier = [...family];
  while (frontier.length) {
    const children = await sessions.find({ rotated_from_session_id: { $in: frontier }, user_id: root.user_id, device_id: root.device_id }).toArray();
    frontier = children.map(child => child._id as unknown as string).filter(id => !family.includes(id));
    family.push(...frontier);
  }
  await sessions.updateMany({ _id: { $in: family }, revoked_at: null } as never, { $set: { revoked_at: new Date() } });
  await (await col("push_devices")).updateMany({ session_id: { $in: family } }, { $set: { is_active: false } });
  return new Response(null, { status: 204 });
});
