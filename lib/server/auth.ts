import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { HttpError } from "./http";
import { one } from "./db";

// Same HS256 token format/claims as the Python backend, so tokens interoperate.
export type Role = "PARENT" | "CAREGIVER" | "SPECIALIST" | "WELLBEING_MANAGER" | "OPERATIONS" | "FINANCE" | "CONTENT" | "SYSTEM_ADMIN";
export type AuthUser = { id: string; role: Role; email: string | null; phone_number: string; sessionId: string };
export type TokenPair = { access_token: string; refresh_token: string; token_type: "bearer"; expires_in: number };

export const ADMIN_ROLES: Role[] = ["OPERATIONS", "SYSTEM_ADMIN", "FINANCE"];
export const OPS_ROLES: Role[] = ["OPERATIONS", "SYSTEM_ADMIN"];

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

type Runner = (sql: string, params?: unknown[]) => Promise<unknown[]>;

export async function createTokenPair(run: Runner, user: { id: string; role: Role }, deviceId: string, deviceLabel: string | null, rotatedFrom: string | null = null): Promise<TokenPair> {
  const refresh = randomBytes(48).toString("base64url");
  const sessionId = randomUUID();
  const now = Math.floor(Date.now() / 1000);
  await run(
    `INSERT INTO sessions (id, user_id, refresh_token_hash, device_id, device_label, expires_at, rotated_from_session_id)
     VALUES ($1,$2,$3,$4,$5, now() + ($6 || ' days')::interval, $7)`,
    [sessionId, user.id, hashRefreshToken(refresh), deviceId, deviceLabel, String(refreshDays()), rotatedFrom],
  );
  const access = await new SignJWT({ sub: user.id, sid: sessionId, role: user.role.toLowerCase(), type: "access" })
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
  const row = await one<{ id: string; role: Role; email: string | null; phone_number: string }>(
    `SELECT u.id, u.role::text AS role, u.email, u.phone_number
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.id = $1 AND s.user_id = $2 AND s.revoked_at IS NULL AND s.expires_at > now()
        AND u.is_active AND u.archived_at IS NULL`,
    [claims.sid, claims.sub],
  ).catch((error: { code?: string }) => { if (error.code === "22P02") return null; throw error; });
  if (!row) throw denied;
  return { ...row, sessionId: claims.sid };
}

export async function requireRole(request: Request, roles: Role[]): Promise<AuthUser> {
  const user = await currentUser(request);
  if (!roles.includes(user.role)) throw new HttpError(403, "Not authorized for this resource");
  return user;
}
