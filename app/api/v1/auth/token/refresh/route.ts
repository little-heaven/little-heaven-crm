import { createTokenPair, hashRefreshToken, invalidCredentials } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { handle, json, readJson, text } from "@/lib/server/http";

export const POST = handle(async (request: Request) => {
  const body = await readJson(request);
  const refresh = text(body, "refresh_token", { min: 1, max: 512, required: true })!;
  const deviceId = text(body, "device_id", { min: 1, max: 255, required: true })!;
  const sessions = await col("sessions");
  const hash = hashRefreshToken(refresh);
  const session = await sessions.findOne({ refresh_token_hash: hash });
  if (!session) throw invalidCredentials();
  if (session.revoked_at) { // replay of a rotated token: revoke every live session of this user
    await sessions.updateMany({ user_id: session.user_id, revoked_at: null }, { $set: { revoked_at: new Date() } });
    throw invalidCredentials();
  }
  const user = await (await col("users")).findOne({ _id: session.user_id } as never);
  if (session.device_id !== deviceId || session.expires_at <= new Date() || !user || !user.is_active || user.archived_at) {
    await sessions.updateOne({ _id: session._id }, { $set: { revoked_at: new Date() } });
    throw invalidCredentials();
  }
  // Atomic single-use rotation: only one concurrent request can revoke the source session.
  const claimed = await sessions.findOneAndUpdate({ _id: session._id, revoked_at: null }, { $set: { revoked_at: new Date() } });
  if (!claimed) throw invalidCredentials();
  return json(await createTokenPair({ id: user._id as unknown as string, role: user.role }, session.device_id, session.device_label ?? null, session._id as unknown as string));
});
