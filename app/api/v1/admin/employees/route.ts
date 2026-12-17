import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const profiles = await (await col("staff_profiles")).find({ archived_at: null }).sort({ display_name: 1 }).toArray();
  const [users, docs] = await Promise.all([byId("users", profiles.map(p => p.user_id)),
    (await col("employee_documents")).find({ staff_id: { $in: profiles.map(p => p._id) } } as never).sort({ created_at: 1 }).toArray()]);
  return json(profiles.flatMap(p => {
    const u = users.get(p.user_id);
    if (!u || u.archived_at || !["caregiver", "specialist"].includes(u.role)) return [];
    return [{ id: p._id, user_id: p.user_id, display_name: p.display_name, phone_number: u.phone_number, email: u.email ?? null, role: u.role,
      is_active: Boolean(u.is_active), is_verified: Boolean(p.is_verified), qualification_category: p.qualification_category ?? null, bio: p.bio ?? null,
      years_experience: p.years_experience ?? 0, timezone: p.timezone ?? "Asia/Kolkata", available_from: [],
      documents: docs.filter(d => d.staff_id === p._id).map(d => ({ id: d._id, document_type: d.document_type, original_filename: d.original_filename, content_type: d.content_type, size_bytes: d.size_bytes })) }];
  }));
});
