import { audit, col } from "@/lib/server/db";
import { bool, HttpError, json, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { insightsOut, WELLBEING_ROLES } from "@/lib/server/wellbeing";

export const PATCH = guarded<{ id: string }>(WELLBEING_ROLES, async (user, request, { id }) => {
  const body = await readJson(request);
  const message = text(body, "message", { min: 2, max: 4000 });
  const visible = bool(body, "is_parent_visible");
  const rows = await col("wellbeing_insights");
  const row = await rows.findOne({ _id: uuid(id) } as never);
  if (!row) throw new HttpError(404, "Wellbeing insight not found");
  const set: Record<string, unknown> = {}; const changes: string[] = [];
  if (message !== undefined) { set.message = message.trim(); changes.push("message"); }
  if (visible !== undefined) { set.is_parent_visible = visible; changes.push("visibility"); }
  if (changes.length) {
    set.updated_at = new Date();
    await rows.updateOne({ _id: row._id }, { $set: set });
    await audit(user.id, "wellbeing_insight", row._id as unknown as string, changes.join(","), "Supportive wellbeing insight updated");
  }
  return json((await insightsOut([{ ...row, ...set }]))[0]);
});
