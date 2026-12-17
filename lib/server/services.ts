import { bool, HttpError, int, text } from "./http";
import type { Doc } from "./db";

export const serviceOut = (s: Doc) => ({ id: s._id, name: s.name, category: s.category, duration_minutes: s.duration_minutes,
  base_price: Number(s.base_price), currency: s.currency, requires_qualification: s.requires_qualification ?? null,
  positioning: s.positioning ?? null, features: s.features ?? [], plan_days: s.plan_days ?? 30,
  allows_caregiver_preference: Boolean(s.allows_caregiver_preference), is_active: Boolean(s.is_active) });

/** Validate a create (full) or update (partial) payload exactly like the former API schemas. */
export function parseService(body: Record<string, unknown>, create: boolean): Doc {
  const values: Doc = {};
  const set = (key: string, value: unknown) => { if (value !== undefined) values[key] = value; };
  const name = text(body, "name", { min: 2, max: 255, required: create });
  set("name", name?.trim());
  set("category", text(body, "category", { min: 2, max: 120, required: create })?.trim().toLowerCase().replace(/ /g, "_"));
  set("duration_minutes", int(body, "duration_minutes", { min: 1, max: 43200 }) ?? (create ? 60 : undefined));
  const price = body.base_price;
  if (price === undefined || price === null) { if (create) throw new HttpError(422, "base_price is required"); }
  else if (typeof price !== "number" || price < 0 || !Number.isInteger(price)) throw new HttpError(422, "base_price must be a whole number of 0 or more");
  else values.base_price = price;
  const currency = text(body, "currency", { min: 3, max: 3 });
  set("currency", currency ? currency.trim().toUpperCase() : create ? "INR" : undefined);
  for (const key of ["requires_qualification", "positioning"]) {
    const value = text(body, key, { max: key === "positioning" ? 255 : 120 });
    if (value !== undefined) values[key] = value.trim() || null;
  }
  if (body.features !== undefined && body.features !== null) {
    if (!Array.isArray(body.features) || body.features.length > 20 || body.features.some(f => typeof f !== "string")) throw new HttpError(422, "features must be up to 20 strings");
    values.features = (body.features as string[]).map(f => f.trim()).filter(Boolean);
  } else if (create) values.features = [];
  set("plan_days", int(body, "plan_days", { min: 1, max: 365 }) ?? (create ? 30 : undefined));
  set("allows_caregiver_preference", bool(body, "allows_caregiver_preference") ?? (create ? false : undefined));
  set("is_active", bool(body, "is_active") ?? (create ? true : undefined));
  return values;
}
