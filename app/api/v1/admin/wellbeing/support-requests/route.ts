import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";
import { supportOut } from "@/lib/server/wellbeing";

export const GET = guarded(["operations", "system_admin", "wellbeing_manager", "specialist"], async () => {
  const rows = await (await col("support_requests")).find({}).sort({ created_at: 1 }).toArray();
  const followUps = await (await col("wellbeing_follow_ups")).find({ support_request_id: { $in: rows.map(r => r._id) } } as never).sort({ created_at: -1 }).toArray();
  return json(rows.map(r => supportOut(r, followUps.find(f => f.support_request_id === r._id))));
});
