import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(["operations", "system_admin", "wellbeing_manager"], async () => {
  const users = await (await col("users")).find({ role: "specialist", is_active: true, archived_at: null }, { projection: { _id: 1 } }).toArray();
  const rows = await (await col("staff_profiles")).find({ user_id: { $in: users.map(u => u._id) }, is_verified: true, archived_at: null } as never).sort({ display_name: 1 }).toArray();
  return json(rows.map(r => ({ id: r._id, display_name: r.display_name, qualification_category: r.qualification_category ?? null })));
});
