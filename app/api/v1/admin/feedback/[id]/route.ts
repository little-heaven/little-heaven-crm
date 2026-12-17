import { audit, col } from "@/lib/server/db";
import { HttpError, json, oneOf, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { reviewerProfile, reviewerRoles } from "@/lib/server/reviews";
import { feedbackOut } from "@/lib/server/reviews2";

export const PATCH = guarded<{ id: string }>(reviewerRoles, async (user, request, { id }) => {
  const body = await readJson(request);
  const status = oneOf(body, "status", ["submitted", "reviewed", "follow_up"] as const);
  const note = text(body, "review_note", { max: 2000 });
  if (status === "submitted") throw new HttpError(400, "Feedback review status must be reviewed or follow_up");
  const rows = await col("booking_feedback");
  const row = await rows.findOne({ _id: uuid(id) } as never);
  if (!row) throw new HttpError(404, "Feedback not found");
  const staff = await reviewerProfile(user);
  const set = { status, review_note: note?.trim() || null, reviewed_by_staff_id: staff?._id ?? null, reviewed_at: new Date(), updated_at: new Date() };
  await rows.updateOne({ _id: row._id }, { $set: set });
  await audit(user.id, "booking_feedback", row._id as unknown as string, "status", `Booking feedback marked ${status}`);
  return json((await feedbackOut([{ ...row, ...set }]))[0]);
});
