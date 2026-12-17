import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const parents = await (await col("parents")).find({}).sort({ created_at: -1 }).toArray();
  const ids = parents.map(p => p._id as unknown as string);
  const users = await byId("users", parents.map(p => p.user_id));
  const babyCounts = new Map((await (await col("babies")).aggregate([{ $match: { parent_id: { $in: ids } } }, { $group: { _id: "$parent_id", n: { $sum: 1 } } }]).toArray()).map(r => [r._id, r.n]));
  const latest = await (await col("bookings")).aggregate([{ $match: { parent_id: { $in: ids } } }, { $sort: { created_at: -1 } }, { $group: { _id: "$parent_id", service_id: { $first: "$service_id" } } }]).toArray();
  const services = await byId("services", latest.map(l => l.service_id));
  const plan = new Map(latest.map(l => [l._id, services.get(l.service_id)?.name ?? null]));
  return json(parents.map(p => {
    const user = users.get(p.user_id);
    return { id: p._id, display_name: p.display_name, phone_number: user?.phone_number ?? "", email: user?.email ?? null,
      profile_completed: Boolean(p.profile_completed), consent_status: p.terms_accepted_at ? "Accepted" : "Pending",
      baby_count: babyCounts.get(p._id) ?? 0, latest_plan: plan.get(p._id) ?? null, created_at: p.created_at };
  }));
});
