import { OPS_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { HttpError } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";

export const DELETE = guarded<{ staffId: string; leaveId: string }>(OPS_ROLES, async (_u, _r, { staffId, leaveId }) => {
  const result = await (await col("staff_leaves")).deleteOne({ _id: uuid(leaveId), staff_id: uuid(staffId) } as never);
  if (!result.deletedCount) throw new HttpError(404, "Leave window not found");
  return new Response(null, { status: 204 });
});
