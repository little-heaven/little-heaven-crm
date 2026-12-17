import { OPS_ROLES, requireRole } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  await requireRole(request, OPS_ROLES);
  return json(await query(`
    SELECT b.id, b.display_name, to_char(b.date_of_birth, 'YYYY-MM-DD') AS date_of_birth, p.id AS parent_id,
           p.display_name AS parent_name, u.phone_number AS parent_phone, u.email AS parent_email, b.created_at
      FROM babies b JOIN parents p ON p.id = b.parent_id JOIN users u ON u.id = p.user_id
     ORDER BY b.created_at DESC`));
});
