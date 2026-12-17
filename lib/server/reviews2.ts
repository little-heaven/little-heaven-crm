import { byId, type Doc } from "./db";
export { reviewerRoles } from "./reviews";

export async function observationsOut(rows: Doc[]) {
  const [babies, staff] = await Promise.all([byId("babies", rows.map(r => r.baby_id)), byId("staff_profiles", rows.flatMap(r => [r.recorded_by_staff_id, r.reviewed_by_staff_id]))]);
  const parents = await byId("parents", [...babies.values()].map(b => b.parent_id));
  return rows.map(r => ({
    id: r._id, baby_id: r.baby_id, baby_name: babies.get(r.baby_id)?.display_name ?? "Unknown baby",
    parent_name: parents.get(babies.get(r.baby_id)?.parent_id)?.display_name ?? "Unknown parent", note: r.note,
    recorded_by_staff_id: r.recorded_by_staff_id, recorder_name: staff.get(r.recorded_by_staff_id)?.display_name ?? null,
    is_approved: Boolean(r.is_approved), reviewed_by_staff_id: r.reviewed_by_staff_id ?? null, created_at: r.created_at,
  }));
}

export async function feedbackOut(rows: Doc[]) {
  const [bookings, parents, staffAll] = await Promise.all([byId("bookings", rows.map(r => r.booking_id)), byId("parents", rows.map(r => r.parent_id)), byId("staff_profiles", rows.map(r => r.reviewed_by_staff_id))]);
  const [users, services, babies] = await Promise.all([byId("users", [...parents.values()].map(p => p.user_id)), byId("services", [...bookings.values()].map(b => b.service_id)), byId("babies", [...bookings.values()].map(b => b.beneficiary_baby_id))]);
  const { col } = await import("./db");
  const assignments = await (await col("assignments")).find({ booking_id: { $in: rows.map(r => r.booking_id) }, is_active: true } as never).toArray();
  const caregivers = await byId("staff_profiles", assignments.map(a => a.staff_id));
  return rows.map(r => {
    const booking = bookings.get(r.booking_id), parent = parents.get(r.parent_id);
    const assignment = assignments.find(a => a.booking_id === r.booking_id);
    return { id: r._id, booking_id: r.booking_id, parent_id: r.parent_id, rating: r.rating, comment: r.comment ?? null, would_recommend: r.would_recommend ?? null,
      status: r.status, review_note: r.review_note ?? null, reviewed_at: r.reviewed_at ?? null, created_at: r.created_at,
      parent_name: parent?.display_name ?? "Unknown parent", parent_email: users.get(parent?.user_id)?.email ?? null,
      baby_name: babies.get(booking?.beneficiary_baby_id)?.display_name ?? null, service_name: services.get(booking?.service_id)?.name ?? "Unknown service",
      scheduled_start: booking?.scheduled_start ?? r.created_at, caregiver_name: caregivers.get(assignment?.staff_id)?.display_name ?? null,
      reviewer_name: staffAll.get(r.reviewed_by_staff_id)?.display_name ?? null };
  });
}
