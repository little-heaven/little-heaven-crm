import { OPS_ROLES } from "@/lib/server/auth";
import { audit, col } from "@/lib/server/db";
import { HttpError, json } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";

export const POST = guarded<{ id: string }>(OPS_ROLES, async (user, _r, { id }) => {
  const rows = await col("notification_outbox");
  const key = uuid(id);
  const row = await rows.findOne({ _id: key } as never);
  if (!row) throw new HttpError(404, "Notification delivery not found");
  if (row.sent_at) throw new HttpError(409, "Notification delivery was already sent");
  if (!row.dead_lettered_at) throw new HttpError(409, "Notification delivery is not dead-lettered");
  // Conditional update so two operators cannot requeue the same delivery twice.
  const res = await rows.updateOne({ _id: key, sent_at: null, dead_lettered_at: { $ne: null } } as never, { $set: { dead_lettered_at: null, attempts: 0, last_error: null, available_at: new Date(), updated_at: new Date() } });
  if (!res.modifiedCount) throw new HttpError(409, "Notification delivery is not dead-lettered");
  await audit(user.id, "notification_outbox", key, "dead_lettered_at", "Operator requeued notification delivery");
  return json({ id: key, status: "queued" });
});
