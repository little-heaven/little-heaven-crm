import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const profiles = await (await col("staff_profiles")).find({ is_verified: true, archived_at: null }).sort({ display_name: 1 }).toArray();
  const users = await byId("users", profiles.map(p => p.user_id));
  const slots = await (await col("availabilities")).find({ staff_id: { $in: profiles.map(p => p._id) }, is_booked: false } as never).sort({ starts_at: 1 }).toArray();
  return json(profiles.flatMap(p => {
    const user = users.get(p.user_id);
    if (!user || user.role !== "caregiver" || !user.is_active || user.archived_at) return [];
    return [{ id: p._id, display_name: p.display_name, phone_number: user.phone_number, email: user.email ?? null,
      qualification_category: p.qualification_category ?? null, bio: p.bio ?? null, years_experience: p.years_experience ?? 0,
      timezone: p.timezone ?? "Asia/Kolkata", available_from: slots.filter(s => s.staff_id === p._id).slice(0, 8).map(s => s.starts_at) }];
  }));
});
