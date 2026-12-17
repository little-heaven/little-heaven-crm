import type { Doc } from "./db";
import { col, audit } from "./db";
import { HttpError } from "./http";
import type { AuthUser, Role } from "./auth";

export const reviewerRoles: Role[] = ["operations", "system_admin", "specialist"];

export const milestoneOut = (r: Doc, parent: Doc, baby: Doc, reviewer?: Doc | null, fallbackReviewer?: string) => ({
  id: r._id, parent_id: r.parent_id, baby_id: r.baby_id, title: r.title, notes: r.notes, status: r.status,
  reviewed_by_staff_id: r.reviewed_by_staff_id ?? null, review_note: r.review_note ?? null, reviewed_at: r.reviewed_at ?? null,
  created_at: r.created_at, parent_name: parent.display_name, baby_name: baby.display_name, reviewer_name: reviewer?.display_name ?? fallbackReviewer ?? null,
});

/** Reviewer's staff profile; operations/system admins may review without one. */
export async function reviewerProfile(user: AuthUser): Promise<Doc | null> {
  const staff = await (await col("staff_profiles")).findOne({ user_id: user.id });
  if (!staff && !["operations", "system_admin"].includes(user.role)) throw new HttpError(403, "Reviewer profile required");
  return staff;
}
export { audit };
