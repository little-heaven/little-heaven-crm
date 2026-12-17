import { requireRole, type AuthUser, type Role } from "./auth";
import { handle, HttpError } from "./http";

export type Ctx<P extends Record<string, string> = Record<string, string>> = { params: Promise<P> };

/** Role-guarded route handler with FastAPI-style errors. */
export function guarded<P extends Record<string, string> = Record<string, string>>(
  roles: Role[], fn: (user: AuthUser, request: Request, params: P) => Promise<Response>,
) {
  return handle(async (request: Request, ctx: Ctx<P>) => {
    const user = await requireRole(request, roles);
    return fn(user, request, (await ctx?.params) ?? ({} as P));
  });
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function uuid(value: string, label = "id"): string {
  if (!UUID.test(value)) throw new HttpError(422, `Invalid ${label}`);
  return value.toLowerCase();
}
export const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : value ?? null);
