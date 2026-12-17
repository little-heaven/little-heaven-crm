import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { consultationsOut } from "@/lib/server/consult";
import { guarded } from "@/lib/server/route";

export const GET = guarded(["operations", "system_admin", "wellbeing_manager"], async () =>
  json(await consultationsOut(await (await col("wellbeing_consultations")).find({}).sort({ created_at: -1 }).toArray())));
