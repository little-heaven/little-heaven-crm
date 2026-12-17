import { OPS_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const count = async (name: string, filter: object = {}) => (await col(name)).countDocuments(filter);
  const staff = await (await col("staff_profiles")).find({ is_verified: true }, { projection: { user_id: 1 } }).toArray();
  const caregivers = await (await col("users")).countDocuments({ _id: { $in: staff.map(s => s.user_id) }, is_active: true, role: { $in: ["caregiver", "specialist"] } } as never);
  const [total_parents, total_children, total_bookings, pending_assignments, active_services] = await Promise.all([
    count("parents"), count("babies"), count("bookings"), count("bookings", { status: "confirmed" }), count("services", { is_active: true })]);
  return json({ total_parents, total_children, total_bookings, active_caregivers: caregivers, pending_assignments, active_services });
});
