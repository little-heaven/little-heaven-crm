import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const bookings = await (await col("bookings")).find({}).sort({ scheduled_start: 1 }).toArray();
  const assignments = await (await col("assignments")).find({ booking_id: { $in: bookings.map(b => b._id) }, is_active: true } as never).toArray();
  const [parents, services, babies, staff] = await Promise.all([byId("parents", bookings.map(b => b.parent_id)), byId("services", bookings.map(b => b.service_id)),
    byId("babies", bookings.map(b => b.beneficiary_baby_id)), byId("staff_profiles", [...assignments.map(a => a.staff_id), ...bookings.map(b => b.preferred_staff_id)])]);
  const users = await byId("users", [...parents.values(), ...staff.values()].map(p => p.user_id));
  return json(bookings.flatMap(b => {
    const parent = parents.get(b.parent_id), service = services.get(b.service_id);
    if (!parent || !service) return [];
    const caregiver = staff.get(assignments.find(a => a.booking_id === b._id)?.staff_id);
    return [{ id: b._id, parent_id: b.parent_id, service_id: b.service_id, beneficiary_baby_id: b.beneficiary_baby_id ?? null, address_id: b.address_id ?? null,
      scheduled_start: b.scheduled_start, scheduled_end: b.scheduled_end, timezone: b.timezone ?? "Asia/Kolkata", status: b.status, version: b.version ?? 1,
      caregiver_id: caregiver?._id ?? null, caregiver_name: caregiver?.display_name ?? null, caregiver_phone: users.get(caregiver?.user_id)?.phone_number ?? null,
      caregiver_qualification: caregiver?.qualification_category ?? null, preferred_caregiver_id: b.preferred_staff_id ?? null,
      preferred_caregiver_name: staff.get(b.preferred_staff_id)?.display_name ?? null, caregiver_preference_status: b.caregiver_preference_status ?? null,
      parent_name: parent.display_name, parent_email: users.get(parent.user_id)?.email ?? null, parent_phone: users.get(parent.user_id)?.phone_number ?? "",
      baby_name: babies.get(b.beneficiary_baby_id)?.display_name ?? null, service_name: service.name, amount_due: Number(service.base_price), currency: service.currency }];
  }));
});
