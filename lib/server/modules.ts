import { HttpError } from "./http";

export const OPERATIONAL_MODULES = new Set(["live-operations", "milestone-reviews", "consultations", "subscriptions", "loyalty", "referrals", "payments", "analytics", "content", "incidents", "consent", "audit-logs", "settings"]);
export function requireOperationalModule(module: string) {
  if (!OPERATIONAL_MODULES.has(module)) throw new HttpError(404, "Operational module not found");
}
