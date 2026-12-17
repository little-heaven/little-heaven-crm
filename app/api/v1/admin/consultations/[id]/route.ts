import { audit, col } from "@/lib/server/db";
import { consultationsOut } from "@/lib/server/consult";
import { date, HttpError, json, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";

export const PATCH = guarded<{ id: string }>(["operations", "system_admin", "wellbeing_manager"], async (user, request, { id }) => {
  const body = await readJson(request);
  const summary = text(body, "publishable_summary", { max: 4000 });
  const scheduled = date(body, "scheduled_at");
  const specialistId = body.specialist_staff_id === undefined || body.specialist_staff_id === null ? undefined : uuid(String(body.specialist_staff_id), "specialist id");
  const rows = await col("wellbeing_consultations");
  const row = await rows.findOne({ _id: uuid(id) } as never);
  if (!row) throw new HttpError(404, "Consultation not found");
  if (specialistId) {
    const profile = await (await col("staff_profiles")).findOne({ _id: specialistId } as never);
    const specialist = profile && await (await col("users")).findOne({ _id: profile.user_id } as never);
    if (!profile?.is_verified || !specialist?.is_active || specialist.role !== "specialist") throw new HttpError(400, "Verified active specialist required");
  }
  if (scheduled && scheduled.getTime() <= Date.now()) throw new HttpError(400, "Consultation must be scheduled in the future");
  const set: Record<string, unknown> = { updated_at: new Date() };
  const rescheduled = (specialistId && specialistId !== row.specialist_staff_id) || (scheduled && scheduled.toISOString() !== row.scheduled_at);
  if (rescheduled) {
    // The video room must be closed with the video provider first; that integration is not ported yet.
    if (row.daily_room_name) throw new HttpError(409, "This consultation has an active video room; close it before rescheduling.");
    Object.assign(set, { call_status: "scheduled", call_ended_at: null, call_version: (row.call_version ?? 1) + 1, daily_room_name: null });
  }
  if (specialistId) set.specialist_staff_id = specialistId;
  if (scheduled) set.scheduled_at = scheduled.toISOString();
  if (summary !== undefined) set.publishable_summary = summary.trim() || null;
  await rows.updateOne({ _id: row._id }, { $set: set });
  await audit(user.id, "consultation", row._id as unknown as string, "schedule", "Consultation schedule or specialist updated");
  return json((await consultationsOut([{ ...row, ...set }]))[0]);
});
