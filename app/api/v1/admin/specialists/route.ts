import { requireRole } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  await requireRole(request, ["OPERATIONS", "SYSTEM_ADMIN", "WELLBEING_MANAGER"]);
  return json(await query(`
    SELECT sp.id, sp.display_name, sp.qualification_category
      FROM staff_profiles sp JOIN users u ON u.id = sp.user_id
     WHERE u.role = 'SPECIALIST' AND u.is_active AND u.archived_at IS NULL
       AND sp.is_verified AND sp.archived_at IS NULL ORDER BY sp.display_name`));
});
