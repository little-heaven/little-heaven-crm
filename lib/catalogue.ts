import seed from "@/seed/services.json";
import { store } from "./store";
import { readiness } from "./readiness";

export type Plan = { label: string; price: string; amount: number };
export type Service = {
  slug: string; title: string; kind: "package" | "service" | "expert" | "soon"; status: string; enabled?: boolean; audiences: string[];
  short: string; duration?: string; booking?: string; price?: string; priceAmount?: number; priceUnit?: string; priceFrom?: boolean; priceNote?: string;
  plans?: Plan[]; included: string[]; excluded: string[]; metaTitle?: string; metaDescription?: string;
  [k: string]: unknown;
};
export type Catalogue = { id: "main"; _about?: unknown; packageComparison?: unknown; services: Service[] };

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");

export async function getCatalogue(): Promise<Catalogue> {
  const doc = (await store.get("catalogue", "main")) as unknown as Catalogue | null;
  if (doc) return doc;
  const s = seed as unknown as { _about?: unknown; packageComparison?: unknown; services: Service[] };
  const fresh: Catalogue = { id: "main", _about: s._about, packageComparison: s.packageComparison, services: s.services };
  await store.put("catalogue", fresh as never);
  return fresh;
}
export const saveCatalogue = (c: Catalogue) => store.put("catalogue", c as never);

export { readiness };
export const slugify = (t: string) => t.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const lines = (v: unknown) => (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((x) => String(x).trim()).filter(Boolean);
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[^\d.]/g, "")); return Number.isFinite(n) && n > 0 ? Math.round(n) : undefined; };

// Turn form input into a service record. Display strings (price, plan prices) are always derived from the amounts.
export function normalizeService(input: Record<string, unknown>, existing?: Service): { service?: Service; error?: string } {
  const title = String(input.title ?? "").trim();
  if (title.length < 3) return { error: "Name is required" };
  const kind = String(input.kind || existing?.kind || "service") as Service["kind"];
  if (!["package", "service", "expert", "soon"].includes(kind)) return { error: "Invalid type" };
  const slug = existing?.slug || slugify(String(input.slug || title));
  if (!slug) return { error: "Invalid name" };
  const audiences = lines(input.audiences);
  if (!audiences.length) return { error: "Pick at least one care group" };

  const plans: Plan[] = (Array.isArray(input.plans) ? (input.plans as Record<string, unknown>[]) : [])
    .map((p) => ({ label: String(p.label ?? "").trim(), amount: num(p.amount) }))
    .filter((p): p is { label: string; amount: number } => !!p.label && !!p.amount)
    .map((p) => ({ label: p.label, amount: p.amount, price: inr(p.amount) }));

  const amount = plans.length ? plans[0].amount : num(input.priceAmount);
  const isSoon = kind === "soon" || input.status === "soon";
  const priceFrom = plans.length > 0 || !!input.priceFrom;
  const out: Service = {
    ...(existing || {}),
    slug, title, kind, audiences,
    status: isSoon ? "soon" : "available",
    enabled: input.enabled === undefined ? existing?.enabled ?? true : input.enabled !== false,
    short: String(input.short ?? "").trim(),
    included: lines(input.included),
    excluded: lines(input.excluded),
    booking: String(input.booking ?? "").trim() || undefined,
    duration: String(input.duration ?? "").trim() || undefined,
    priceUnit: String(input.priceUnit ?? "").trim() || undefined,
    priceNote: String(input.priceNote ?? "").trim() || undefined,
    metaTitle: String(input.metaTitle ?? "").trim() || undefined,
    metaDescription: String(input.metaDescription ?? "").trim() || undefined,
    plans: plans.length ? plans : undefined,
    priceAmount: amount,
    priceFrom: amount ? priceFrom : undefined,
    price: amount ? `${priceFrom ? "From " : ""}${inr(amount)}` : isSoon ? "Coming soon" : "Pricing on enquiry",
  };
  if (!out.short) return { error: "Add a one-line description" };
  // Longer explanation, steps and FAQs. Only replaced when the form sends them, so older records keep what they have.
  if (input.about !== undefined) out.about = String(input.about ?? "").trim() || undefined;
  if (input.how !== undefined) out.how = lines(input.how);
  if (input.safetyNote !== undefined) out.safetyNote = String(input.safetyNote ?? "").trim();
  if (input.faqs !== undefined) {
    out.faqs = lines(input.faqs).map((l) => { const [q, ...a] = l.split("|"); return { q: q.trim(), a: a.join("|").trim() }; }).filter((f) => f.q && f.a);
  }
  if (!existing) { out.sources ??= []; out.faqs ??= []; out.compare ??= []; out.safetyNote ??= ""; }
  // A plan that is not complete cannot go live. A new one is saved switched off; an already-live one is left as it is.
  const ready = readiness(out as never);
  if (!ready.ready && out.enabled && !(existing && existing.enabled !== false)) out.enabled = false;
  for (const k of Object.keys(out)) if (out[k] === undefined) delete out[k];
  return { service: out };
}
