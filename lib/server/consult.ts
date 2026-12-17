import { byId, type Doc } from "./db";

export function joinStatus(row: Doc): string {
  if (["ended", "cancelled"].includes(row.call_status)) return row.call_status;
  const at = new Date(row.scheduled_at);
  const zoned = typeof row.scheduled_at === "string" && /(Z|[+-]\d{2}:?\d{2})$/.test(row.scheduled_at);
  if (!row.specialist_staff_id || Number.isNaN(at.getTime()) || !zoned) return "awaiting_schedule";
  const early = Number(process.env.DAILY_JOIN_EARLY_MINUTES ?? 10), window = Number(process.env.DAILY_CALL_WINDOW_MINUTES ?? 120);
  const now = Date.now();
  if (now >= at.getTime() + window * 60_000) return "expired";
  if (!process.env.DAILY_API_KEY) return "unavailable";
  return now >= at.getTime() - early * 60_000 ? "available" : "scheduled";
}

export async function consultationsOut(rows: Doc[]) {
  const [parents, staff] = await Promise.all([byId("parents", rows.map(r => r.parent_id)), byId("staff_profiles", rows.map(r => r.specialist_staff_id))]);
  return rows.map(r => ({
    id: r._id, parent_id: r.parent_id, parent_name: parents.get(r.parent_id)?.display_name ?? "Unknown parent",
    specialist_staff_id: r.specialist_staff_id ?? null, specialist_name: staff.get(r.specialist_staff_id)?.display_name ?? null,
    scheduled_at: r.scheduled_at, publishable_summary: r.publishable_summary ?? null,
    status: ["ended", "cancelled"].includes(r.call_status) ? r.call_status : r.scheduled_at === "requested" ? "requested" : "scheduled",
    join_status: joinStatus(r), created_at: r.created_at,
  }));
}
