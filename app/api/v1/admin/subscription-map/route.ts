import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

const PLANS = new Set(["essential", "elite", "premium", "platinum"]);

export const GET = guarded(OPS_ROLES, async () => {
  const bookings = await (await col("bookings")).find({}).sort({ scheduled_start: -1 }).toArray();
  const services = await byId("services", bookings.map(b => b.service_id));
  const selected = bookings.filter(b => { const s = services.get(b.service_id);
    return s && (s.category === "monthly_plan" || PLANS.has(String(s.name).trim().toLowerCase())) && b.status !== "cancelled"; });
  const [addresses, babies, parents] = await Promise.all([byId("addresses", selected.map(b => b.address_id)), byId("babies", selected.map(b => b.beneficiary_baby_id)), byId("parents", selected.map(b => b.parent_id))]);
  const visits = await (await col("visits")).find({ booking_id: { $in: selected.map(b => b._id) } } as never).toArray();
  const reports = await (await col("visit_reports")).find({ visit_id: { $in: visits.map(v => v._id) } } as never).toArray();
  return json(selected.map(b => {
    const s = services.get(b.service_id)!, baby = babies.get(b.beneficiary_baby_id), a = addresses.get(b.address_id);
    const visitIds = visits.filter(v => v.booking_id === b._id).map(v => v._id);
    return { booking_id: b._id, baby_id: baby?._id ?? null, baby_name: baby?.display_name ?? "Baby not selected", baby_date_of_birth: baby?.date_of_birth ?? null,
      parent_name: parents.get(b.parent_id)?.display_name ?? "Unknown parent", service_name: s.name, scheduled_start: b.scheduled_start, scheduled_end: b.scheduled_end,
      plan_days: s.plan_days ?? 30, status: b.status,
      address: a ? { line1: a.line1, line2: a.line2 ?? null, city: a.city, region: a.region ?? null, postal_code: a.postal_code ?? null, latitude: a.latitude ?? null, longitude: a.longitude ?? null } : null,
      reports: reports.filter(r => visitIds.includes(r.visit_id)).map(r => ({ summary: r.summary, created_at: r.created_at })),
      completed_services: bookings.filter(p => p.parent_id === b.parent_id && p.beneficiary_baby_id === b.beneficiary_baby_id && p.status === "completed")
        .map(p => ({ service_name: services.get(p.service_id)?.name ?? "", completed_at: p.scheduled_end, status: p.status })) };
  }));
});
