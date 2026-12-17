import { OPS_ROLES, requireRole } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  await requireRole(request, OPS_ROLES);
  return json(await query(`
    SELECT p.id, p.display_name, u.phone_number, u.email, p.profile_completed,
           CASE WHEN p.terms_accepted_at IS NOT NULL THEN 'Accepted' ELSE 'Pending' END AS consent_status,
           (SELECT count(*) FROM babies b WHERE b.parent_id = p.id)::int AS baby_count,
           (SELECT s.name FROM bookings bk JOIN services s ON s.id = bk.service_id
             WHERE bk.parent_id = p.id ORDER BY bk.created_at DESC LIMIT 1) AS latest_plan,
           p.created_at
      FROM parents p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC`));
});
