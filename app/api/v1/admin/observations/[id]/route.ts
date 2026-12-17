import { audit, col } from "@/lib/server/db";
import { bool, HttpError, json, readJson } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { reviewerProfile, reviewerRoles } from "@/lib/server/reviews";
import { observationsOut } from "@/lib/server/reviews2";

export const PATCH = guarded<{ id: string }>(reviewerRoles, async (user, request, { id }) => {
  const approved = bool(await readJson(request), "is_approved");
  if (approved === undefined) throw new HttpError(422, "is_approved is required");
  const rows = await col("observations");
  const row = await rows.findOne({ _id: uuid(id) } as never);
  if (!row) throw new HttpError(404, "Observation not found");
  const staff = await reviewerProfile(user);
  const set = { is_approved: approved, reviewed_by_staff_id: staff?._id ?? null, updated_at: new Date() };
  await rows.updateOne({ _id: row._id }, { $set: set });
  await audit(user.id, "observation", row._id as unknown as string, "is_approved", approved ? "Staff observation approved for parent visibility" : "Staff observation withdrawn from parent visibility");
  return json((await observationsOut([{ ...row, ...set }]))[0]);
});
