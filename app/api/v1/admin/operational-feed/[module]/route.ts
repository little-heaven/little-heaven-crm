import { OPS_ROLES } from "@/lib/server/auth";
import { byId, col, type Doc } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { joinStatus } from "@/lib/server/consult";
import { requireOperationalModule } from "@/lib/server/modules";
import { guarded } from "@/lib/server/route";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const day = (d: unknown) => (d instanceof Date ? `${String(d.getUTCDate()).padStart(2, "0")} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : "");
const sorted = async (name: string, field = "created_at") => (await col(name)).find({}).sort({ [field]: -1 }).toArray();
const row = (r: Doc, title: string, subtitle: string, status: string, owner: string, date_label: unknown, value: string, id = r._id) =>
  ({ id, title, subtitle, status, owner, date_label, value, created_at: r.created_at, updated_at: r.updated_at ?? r.created_at });

/** Read-only projections of real domain records (never copied into admin_operational_records). */
export const GET = guarded<{ module: string }>(OPS_ROLES, async (_u, _r, { module }) => {
  requireOperationalModule(module);
  let rows: ReturnType<typeof row>[] = [];
  if (module === "consultations") {
    const items = await sorted("wellbeing_consultations");
    const [parents, staff] = await Promise.all([byId("parents", items.map(i => i.parent_id)), byId("staff_profiles", items.map(i => i.specialist_staff_id))]);
    rows = items.map(i => row(i, "Wellbeing consultation", parents.get(i.parent_id)?.display_name ?? "Unknown parent", i.scheduled_at ? "Scheduled" : "Requested",
      staff.get(i.specialist_staff_id)?.display_name ?? "Unassigned", i.scheduled_at || "Not scheduled", i.publishable_summary || "Summary pending"));
    void joinStatus;
  } else if (module === "incidents") {
    const items = await sorted("incidents");
    const [reporters, visits] = await Promise.all([byId("staff_profiles", items.map(i => i.reported_by_staff_id)), byId("visits", items.map(i => i.visit_id))]);
    const bookings = await byId("bookings", [...visits.values()].map(v => v.booking_id));
    const services = await byId("services", [...bookings.values()].map(b => b.service_id));
    rows = items.map(i => row(i, "Visit incident", services.get(bookings.get(visits.get(i.visit_id)?.booking_id)?.service_id)?.name ?? String(i.description ?? "").slice(0, 80) ?? "Incident",
      i.severity, reporters.get(i.reported_by_staff_id)?.display_name ?? "Unknown reporter", day(i.created_at), i.description));
  } else if (module === "content") {
    rows = (await sorted("educational_content", "updated_at")).map(i => row(i, i.title, `${String(i.locale).toUpperCase()} educational content`,
      i.is_published ? "Published" : "Draft", "Content Team", day(i.updated_at), String(i.body).slice(0, 120)));
  } else if (module === "consent") {
    const items = await sorted("parent_consents", "updated_at");
    const [parents, defs] = await Promise.all([byId("parents", items.map(i => i.parent_id)), byId("consent_definitions", items.map(i => i.consent_definition_id))]);
    rows = items.map(i => row(i, parents.get(i.parent_id)?.display_name ?? "Unknown parent", defs.get(i.consent_definition_id)?.purpose_label ?? "Consent",
      i.is_granted ? "Accepted" : "Withdrawn", "Parent", day(i.updated_at), defs.get(i.consent_definition_id)?.code ?? ""));
  } else if (module === "subscriptions") {
    const items = await sorted("subscriptions");
    const [parents, plans] = await Promise.all([byId("parents", items.map(i => i.parent_id)), byId("plans", items.map(i => i.plan_id))]);
    rows = items.map(i => { const plan = plans.get(i.plan_id); const label = plan?.name ?? "Unknown plan";
      return row(i, parents.get(i.parent_id)?.display_name ?? "Unknown parent", label, i.is_active ? "Active" : "Inactive", "Parent",
        i.renews_at ? day(i.renews_at) : "No renewal date", plan ? `${label} · ₹${Number(plan.price).toLocaleString("en-IN", { maximumFractionDigits: 0 })}` : label); });
  } else if (module === "loyalty") {
    const ledger = await sorted("loyalty_ledger_entries");
    const balances = new Map<string, number>(), latest = new Map<string, Doc>();
    for (const e of ledger) { balances.set(e.parent_id, (balances.get(e.parent_id) ?? 0) + e.points_delta); if (!latest.has(e.parent_id)) latest.set(e.parent_id, e); }
    const parents = await byId("parents", [...balances.keys()]);
    rows = [...balances].map(([pid, balance]) => { const e = latest.get(pid)!;
      return row(e, parents.get(pid)?.display_name ?? "Unknown parent", "Little Heaven Circle", "Active", "Operations", day(e.created_at), `${balance} points`); });
  } else if (module === "referrals") {
    const items = await sorted("referrals");
    const parents = await byId("parents", items.flatMap(i => [i.referring_parent_id, i.referred_parent_id]));
    rows = items.map(i => row(i, parents.get(i.referring_parent_id)?.display_name ?? "Unknown parent",
      i.referred_parent_id ? `Referred ${parents.get(i.referred_parent_id)?.display_name}` : "Registration pending",
      i.is_qualified ? "Qualified" : "Pending validation", "Operations", day(i.created_at), i.is_qualified ? "Reward eligible" : "Awaiting validation"));
  }
  return json(rows);
});
