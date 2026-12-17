import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";
import { WELLBEING_ROLES } from "@/lib/server/wellbeing";

export const GET = guarded(["wellbeing_manager", "specialist", "operations", "system_admin"], async () => {
  const rows = await (await col("wellbeing_escalations")).find({ status: { $in: ["open", "in_review"] } }).sort({ created_at: 1 }).toArray();
  void WELLBEING_ROLES;
  return json(rows.map(r => ({ id: r._id, checkin_id: r.checkin_id, status: r.status, assigned_manager_id: r.assigned_manager_id ?? null })));
});
