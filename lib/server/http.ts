import { NextResponse } from "next/server";

/** FastAPI-compatible error body: the portal reads `detail`. */
export class HttpError extends Error {
  constructor(public status: number, public detail: string, public headers?: Record<string, string>) { super(detail); }
}

export const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
  NextResponse.json(body, { status, headers });

export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try { return await fn(...args); }
    catch (error) {
      if (error instanceof HttpError) return json({ detail: error.detail }, error.status, error.headers);
      console.error("api error", error instanceof Error ? error.message : "unknown");
      return json({ detail: "The service is temporarily unavailable. Please try again." }, 500);
    }
  };
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    if (body && typeof body === "object" && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch { /* fall through */ }
  throw new HttpError(422, "Request body must be a JSON object");
}

export function text(body: Record<string, unknown>, key: string, opts: { min?: number; max: number; required?: boolean }): string | undefined {
  const value = body[key];
  if (value === undefined || value === null) {
    if (opts.required) throw new HttpError(422, `${key} is required`);
    return undefined;
  }
  if (typeof value !== "string" || value.length < (opts.min ?? 0) || value.length > opts.max) {
    throw new HttpError(422, `${key} must be a string of ${opts.min ?? 0}-${opts.max} characters`);
  }
  return value;
}

export function int(body: Record<string, unknown>, key: string, opts: { min: number; max: number; required?: boolean }): number | undefined {
  const value = body[key];
  if (value === undefined || value === null) { if (opts.required) throw new HttpError(422, `${key} is required`); return undefined; }
  if (typeof value !== "number" || !Number.isInteger(value) || value < opts.min || value > opts.max) throw new HttpError(422, `${key} must be an integer between ${opts.min} and ${opts.max}`);
  return value;
}
export function bool(body: Record<string, unknown>, key: string): boolean | undefined {
  const value = body[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "boolean") throw new HttpError(422, `${key} must be true or false`);
  return value;
}
export function date(body: Record<string, unknown>, key: string, required = false): Date | undefined {
  const value = body[key];
  if (value === undefined || value === null) { if (required) throw new HttpError(422, `${key} is required`); return undefined; }
  const parsed = typeof value === "string" ? new Date(value) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) throw new HttpError(422, `${key} must be an ISO date-time`);
  return parsed;
}
export function oneOf<T extends string>(body: Record<string, unknown>, key: string, allowed: readonly T[]): T {
  const value = body[key];
  if (typeof value !== "string" || !allowed.includes(value as T)) throw new HttpError(422, `${key} must be one of: ${allowed.join(", ")}`);
  return value as T;
}
