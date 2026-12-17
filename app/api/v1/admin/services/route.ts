import { OPS_ROLES, requireRole } from "@/lib/server/auth";
import { query } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  await requireRole(request, OPS_ROLES);
  return json(await query(`
    SELECT id, name, category, duration_minutes, base_price::float8 AS base_price, currency, requires_qualification,
           positioning, COALESCE(features, '[]'::json) AS features, plan_days, allows_caregiver_preference, is_active
      FROM services ORDER BY created_at`));
});
