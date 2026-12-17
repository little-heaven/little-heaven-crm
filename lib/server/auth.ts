import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { HttpError } from "./http";
import { col, newId } from "./db";

// Same HS256 token format/claims as the Python backend, so tokens interoperate.
export type Role = "parent" | "caregiver" | "specialist" | "wellbeing_manager" | "operations" | "finance" | "content" | "system_admin";
export type AuthUser = { id: string; role: Role; email: string | null; phone_number: string; sessionId: string };
export type TokenPair = { access_token: string; refresh_token: string; token_type: "bearer"; expires_in: number };

export const ADMIN_ROLES: Role[] = ["operations", "system_admin", "finance"];
export const OPS_ROLES: Role[] = ["operations", "system_admin"];

const secret = () => {
  const value = process.env.SECRET_KEY;
  if (!value || (process.env.NODE_ENV === "production" && value.length < 32)) throw new HttpError(503, "Authentication is not configured");
  return new TextEncoder().encode(value);
};
const accessMinutes = () => Number(process.env.ACCESS_TOKEN_EXPIRE_MINUTES ?? 30);
const refreshDays = () => Number(process.env.REFRESH_TOKEN_EXPIRE_DAYS ?? 30);

export const hashRefreshToken = (token: string) => createHash("sha256").update(token).digest("hex");
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export const invalidCredentials = () => new HttpError(401, "Invalid credentials", { "WWW-Authenticate": "Bearer" });

export async function createTokenPair(user: { id: string; role: Role }, deviceId: string, deviceLabel: string | null, rotatedFrom: string | null = null): Promise<TokenPair> {
  const refresh = randomBytes(48).toString("base64url");
  const sessionId = newId();
  const now = Math.floor(Date.now() / 1000);
  await (await col("sessions")).insertOne({
    _id: sessionId, user_id: user.id, refresh_token_hash: hashRefreshToken(refresh), device_id: deviceId, device_label: deviceLabel,
    expires_at: new Date(Date.now() + refreshDays() * 86_400_000), revoked_at: null, rotated_from_session_id: rotatedFrom,
    created_at: new Date(), updated_at: new Date(),
  } as never);
  const access = await new SignJWT({ sub: user.id, sid: sessionId, role: user.role, type: "access" })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt(now).setExpirationTime(now + accessMinutes() * 60).sign(secret());
  return { access_token: access, refresh_token: refresh, token_type: "bearer", expires_in: accessMinutes() * 60 };
}

export async function currentUser(request: Request): Promise<AuthUser> {
  const [scheme, token] = (request.headers.get("authorization") ?? "").split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) throw new HttpError(401, "Not authenticated", { "WWW-Authenticate": "Bearer" });
  const denied = new HttpError(401, "Could not validate credentials", { "WWW-Authenticate": "Bearer" });
  let claims;
  try { claims = (await jwtVerify(token, secret(), { algorithms: ["HS256"], requiredClaims: ["exp", "iat", "sub", "sid"] })).payload; }
  catch (error) { if (error instanceof HttpError) throw error; throw denied; }
  if (claims.type !== "access" || typeof claims.sub !== "string" || typeof claims.sid !== "string") throw denied;
  const session = await (await col("sessions")).findOne({ _id: claims.sid, user_id: claims.sub, revoked_at: null, expires_at: { $gt: new Date() } } as never);
  if (!session) throw denied;
  const user = await (await col("users")).findOne({ _id: claims.sub, is_active: true, archived_at: null } as never);
  if (!user) throw denied;
  return { id: user._id as unknown as string, role: user.role, email: user.email ?? null, phone_number: user.phone_number, sessionId: claims.sid };
}

export async function requireRole(request: Request, roles: Role[]): Promise<AuthUser> {
  const user = await currentUser(request);
  if (!roles.includes(user.role)) throw new HttpError(403, "Not authorized for this resource");
  return user;
}
