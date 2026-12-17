import { ADMIN_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(ADMIN_ROLES, async () => {
  const rows = await (await col("notification_outbox")).find({}).sort({ created_at: -1 }).limit(100).toArray();
  const pending = rows.filter(r => !r.sent_at);
  const now = Date.now();
  return json({
    queued_count: pending.length, failed_count: pending.filter(r => r.last_error).length, dead_lettered_count: pending.filter(r => r.dead_lettered_at).length,
    due_count: pending.filter(r => !r.dead_lettered_at && r.available_at && new Date(r.available_at).getTime() <= now).length, sent_count: rows.length - pending.length,
    items: rows.slice(0, 25).map(r => ({ id: r._id, kind: r.kind, attempts: r.attempts ?? 0, last_error: r.last_error ?? null, dead_lettered_at: r.dead_lettered_at ?? null,
      available_at: r.available_at ?? null, sent_at: r.sent_at ?? null, created_at: r.created_at })),
  });
});
