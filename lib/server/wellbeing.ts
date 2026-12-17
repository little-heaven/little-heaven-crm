import type { Role } from "./auth";
import { byId, col, type Doc } from "./db";

export const WELLBEING_ROLES: Role[] = ["wellbeing_manager", "specialist", "operations", "system_admin"];

export const supportOut = (r: Doc, f?: Doc | null) => ({ id: r._id, parent_id: r.parent_id, checkin_id: r.checkin_id ?? null, note: r.note ?? null,
  created_at: r.created_at, assigned_staff_id: f?.assigned_staff_id ?? null, outcome_note: f?.outcome_note ?? null });

export async function insightsOut(rows: Doc[]) {
  const profiles = await byId("wellbeing_profiles", rows.map(r => r.wellbeing_profile_id));
  const parents = await byId("parents", [...profiles.values()].map(p => p.parent_id));
  return rows.map(r => { const p = profiles.get(r.wellbeing_profile_id);
    return { id: r._id, wellbeing_profile_id: r.wellbeing_profile_id, message: r.message, is_parent_visible: Boolean(r.is_parent_visible), created_at: r.created_at,
      parent_id: p?.parent_id ?? "00000000-0000-0000-0000-000000000000", parent_name: parents.get(p?.parent_id)?.display_name ?? "Unknown parent" }; });
}
export const latestFollowUp = async (requestId: string) => (await (await col("wellbeing_follow_ups")).find({ support_request_id: requestId }).sort({ created_at: -1 }).limit(1).toArray())[0] ?? null;
