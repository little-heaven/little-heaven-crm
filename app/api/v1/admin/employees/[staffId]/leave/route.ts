import { OPS_ROLES } from "@/lib/server/auth";
import { col, newId, out } from "@/lib/server/db";
import { bool, date, HttpError, json, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";

const leaveOut = (l: Record<string, unknown>) => { const { created_at: _c, updated_at: _u, ...rest } = out(l as { _id: string } & Record<string, unknown>) as Record<string, unknown>; return rest; };
async function requireStaff(id: string) {
  if (!(await (await col("staff_profiles")).findOne({ _id: id } as never))) throw new HttpError(404, "Employee not found");
}

export const GET = guarded<{ staffId: string }>(OPS_ROLES, async (_u, _r, { staffId }) => {
  const id = uuid(staffId, "employee id"); await requireStaff(id);
  return json((await (await col("staff_leaves")).find({ staff_id: id }).sort({ starts_at: 1 }).toArray()).map(leaveOut));
});

export const POST = guarded<{ staffId: string }>(OPS_ROLES, async (_u, request, { staffId }) => {
  const id = uuid(staffId, "employee id");
  const body = await readJson(request);
  const starts = date(body, "starts_at", true)!, ends = date(body, "ends_at", true)!;
  if (ends <= starts) throw new HttpError(422, "ends_at must be after starts_at");
  const reason = text(body, "reason", { max: 255 });
  await requireStaff(id);
  const leaves = await col("staff_leaves");
  if (await leaves.findOne({ staff_id: id, is_approved: true, starts_at: { $lt: ends }, ends_at: { $gt: starts } })) throw new HttpError(409, "Leave window overlaps an existing leave");
  const doc = { _id: newId(), staff_id: id, starts_at: starts, ends_at: ends, reason: reason ?? null, is_approved: bool(body, "is_approved") ?? true, created_at: new Date(), updated_at: new Date() };
  await leaves.insertOne(doc as never);
  return json(leaveOut(doc), 201);
});
