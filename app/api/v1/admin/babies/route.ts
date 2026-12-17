import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const babies = await (await col("babies")).find({}).sort({ created_at: -1 }).toArray();
  const parents = await byId("parents", babies.map(b => b.parent_id));
  const users = await byId("users", [...parents.values()].map(p => p.user_id));
  return json(babies.flatMap(b => {
    const parent = parents.get(b.parent_id); if (!parent) return [];
    const user = users.get(parent.user_id);
    return [{ id: b._id, display_name: b.display_name, date_of_birth: b.date_of_birth instanceof Date ? b.date_of_birth.toISOString().slice(0, 10) : b.date_of_birth,
      parent_id: parent._id, parent_name: parent.display_name, parent_phone: user?.phone_number ?? "", parent_email: user?.email ?? null, created_at: b.created_at }];
  }));
});
