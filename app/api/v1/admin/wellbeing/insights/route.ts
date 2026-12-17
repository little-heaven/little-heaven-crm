import { audit, col, newId } from "@/lib/server/db";
import { bool, HttpError, json, readJson, text } from "@/lib/server/http";
import { guarded, uuid } from "@/lib/server/route";
import { insightsOut, WELLBEING_ROLES } from "@/lib/server/wellbeing";

export const GET = guarded(WELLBEING_ROLES, async () =>
  json(await insightsOut(await (await col("wellbeing_insights")).find({}).sort({ created_at: -1 }).limit(200).toArray())));

export const POST = guarded(WELLBEING_ROLES, async (user, request) => {
  const body = await readJson(request);
  const parentId = uuid(String(body.parent_id ?? ""), "parent id");
  const message = text(body, "message", { min: 2, max: 4000, required: true })!.trim();
  const profile = await (await col("wellbeing_profiles")).findOne({ parent_id: parentId });
  if (!profile) throw new HttpError(404, "Parent wellbeing profile not found");
  const doc = { _id: newId(), wellbeing_profile_id: profile._id, message, is_parent_visible: bool(body, "is_parent_visible") ?? false, created_at: new Date(), updated_at: new Date() };
  await (await col("wellbeing_insights")).insertOne(doc as never);
  await audit(user.id, "wellbeing_insight", doc._id, "created", "Supportive wellbeing insight created");
  return json((await insightsOut([doc]))[0], 201);
});
