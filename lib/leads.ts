// Areas shown in the Add lead dropdown (same list as the website). "Other" lets you type any other area.
export const BLR_AREAS = ["Indiranagar", "Koramangala", "HSR Layout", "Whitefield", "Jayanagar", "JP Nagar", "Marathahalli", "Bellandur", "Sarjapur Road", "Hebbal", "Yelahanka", "Electronic City"];
export const STATUSES = ["new", "contacted", "qualified", "booked", "lost"] as const;
export type Status = (typeof STATUSES)[number];

export type Lead = {
  id: string; name: string; phone: string; city: string; area?: string; plan: string; mode: string; need: string; startDate: string;
  source: string; status: Status; notes: { at: string; text: string }[]; createdAt: string; updatedAt: string;
  [k: string]: unknown;
};

export type LeadInput = { name: string; phone: string; city: string; area: string; plan: string; mode: string; need: string; startDate: string; source: string };
const clip = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

// Indian mobile: strip +91 / 0, then 10 digits starting 6-9.
export function cleanPhone(v: unknown): string | null {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
}

export function parseLead(body: Record<string, unknown>, source: string): { lead?: LeadInput; error?: string } {
  const name = clip(body.name, 80);
  if (!/^[\p{L}][\p{L} .'-]{1,}$/u.test(name)) return { error: "Enter a valid name" };
  const phone = cleanPhone(body.phone);
  if (!phone) return { error: "Enter a valid 10-digit mobile number" };
  return { lead: { name, phone, city: clip(body.city, 60), area: clip(body.area, 60), plan: clip(body.plan, 120), mode: clip(body.mode, 30), need: clip(body.need, 600), startDate: clip(body.startDate, 20), source: clip(body.source, 60) || source } };
}
