import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";
import { feedbackOut, reviewerRoles } from "@/lib/server/reviews2";

export const GET = guarded(reviewerRoles, async () =>
  json(await feedbackOut(await (await col("booking_feedback")).find({}).sort({ created_at: -1 }).toArray())));
