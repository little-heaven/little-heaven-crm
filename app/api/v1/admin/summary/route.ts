import { OPS_ROLES, requireRole } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  await requireRole(request, OPS_ROLES);
  const row = await one<Record<string, number>>(`SELECT
    (SELECT count(*) FROM parents)::int AS total_parents,
    (SELECT count(*) FROM babies)::int AS total_children,
    (SELECT count(*) FROM bookings)::int AS total_bookings,
    (SELECT count(*) FROM staff_profiles sp JOIN users u ON u.id = sp.user_id
       WHERE u.is_active AND sp.is_verified AND u.role IN ('CAREGIVER','SPECIALIST'))::int AS active_caregivers,
    (SELECT count(*) FROM bookings WHERE status = 'CONFIRMED')::int AS pending_assignments,
    (SELECT count(*) FROM services WHERE is_active)::int AS active_services`);
  return json(row);
});
