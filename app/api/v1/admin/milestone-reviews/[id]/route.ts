import { col } from "@/lib/server/db";
import { HttpError, json, oneOf, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { milestoneOut, reviewerProfile, reviewerRoles } from "@/lib/server/reviews";

export const PATCH = guarded<{ id: string }>(reviewerRoles, async (user, request, { id }) => {
  const body = await readJson(request);
  const status = oneOf(body, "status", ["pending", "reviewed", "follow_up"] as const);
  const note = text(body, "review_note", { max: 5000 });
  if (status === "pending") throw new HttpError(400, "Review status must be reviewed or follow_up");
  const rows = await col("milestone_submissions");
  const row = await rows.findOne({ _id: uuid(id) } as never);
  if (!row) throw new HttpError(404, "Milestone submission not found");
  const staff = await reviewerProfile(user);
  const set = { status, review_note: note?.trim() || null, reviewed_by_staff_id: staff?._id ?? null, reviewed_at: new Date(), updated_at: new Date() };
  await rows.updateOne({ _id: row._id }, { $set: set });
  const [parent, baby] = await Promise.all([(await col("parents")).findOne({ _id: row.parent_id } as never), (await col("babies")).findOne({ _id: row.baby_id } as never)]);
  return json(milestoneOut({ ...row, ...set }, parent ?? { display_name: "Unknown parent" }, baby ?? { display_name: "Unknown baby" }, staff, user.email ?? user.phone_number));
});
