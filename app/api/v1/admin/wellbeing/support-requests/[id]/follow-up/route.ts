import { audit, col, newId } from "@/lib/server/db";
import { HttpError, json, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { latestFollowUp, supportOut } from "@/lib/server/wellbeing";

export const POST = guarded<{ id: string }>(["operations", "system_admin", "wellbeing_manager", "specialist"], async (user, request, { id }) => {
  const body = await readJson(request);
  const staffId = body.assigned_staff_id == null ? null : uuid(String(body.assigned_staff_id), "staff id");
  const note = text(body, "outcome_note", { max: 2000 });
  const reqRow = await (await col("support_requests")).findOne({ _id: uuid(id) } as never);
  if (!reqRow) throw new HttpError(404, "Support request not found");
  if (staffId && !(await (await col("staff_profiles")).findOne({ _id: staffId } as never))) throw new HttpError(404, "Assigned staff member not found");
  const followUps = await col("wellbeing_follow_ups");
  const existing = await latestFollowUp(reqRow._id as unknown as string);
  const set = { assigned_staff_id: staffId, outcome_note: note?.trim() || null, updated_at: new Date() };
  const doc = existing ? { ...existing, ...set } : { _id: newId(), support_request_id: reqRow._id, ...set, created_at: new Date() };
  if (existing) await followUps.updateOne({ _id: existing._id }, { $set: set }); else await followUps.insertOne(doc as never);
  await audit(user.id, "support_request", reqRow._id as unknown as string, "follow_up", "Support follow-up updated");
  return json(supportOut(reqRow, doc));
});
