import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";
import { reviewerRoles, milestoneOut } from "@/lib/server/reviews";

export const GET = guarded(reviewerRoles, async () => {
  const rows = await (await col("milestone_submissions")).find({}).sort({ created_at: -1 }).toArray();
  const [parents, babies, staff] = await Promise.all([byId("parents", rows.map(r => r.parent_id)), byId("babies", rows.map(r => r.baby_id)), byId("staff_profiles", rows.map(r => r.reviewed_by_staff_id))]);
  return json(rows.flatMap(r => parents.has(r.parent_id) && babies.has(r.baby_id) ? [milestoneOut(r, parents.get(r.parent_id)!, babies.get(r.baby_id)!, staff.get(r.reviewed_by_staff_id))] : []));
});
