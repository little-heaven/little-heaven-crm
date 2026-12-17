import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async (_user, request) => {
  const n = Number(new URL(request.url).searchParams.get("limit") ?? 100);
  const limit = Math.max(1, Math.min(Number.isFinite(n) ? Math.floor(n) : 100, 500));
  const rows = await (await col("employee_sync_telemetry")).find({}).sort({ occurred_at: -1 }).limit(limit).toArray();
  const staff = await byId("staff_profiles", rows.map(r => r.staff_id));
  return json(rows.map(r => ({ id: r._id, staff_id: r.staff_id, staff_name: staff.get(r.staff_id)?.display_name ?? "Unknown caregiver", device_id: r.device_id,
    event_type: r.event_type, network_type: r.network_type ?? null, queued_actions: r.queued_actions ?? 0,
    offline_duration_seconds: r.offline_duration_seconds ?? null, app_version: r.app_version ?? null, occurred_at: r.occurred_at })));
});
