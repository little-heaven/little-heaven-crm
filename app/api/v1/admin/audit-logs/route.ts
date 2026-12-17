import { OPS_ROLES } from "@/lib/server/auth";
import { col, out } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async (_user, request) => {
  const requested = Number(new URL(request.url).searchParams.get("limit") ?? 100);
  const limit = Math.max(1, Math.min(Number.isFinite(requested) ? Math.floor(requested) : 100, 500));
  const rows = await (await col("change_audits")).find({}).sort({ created_at: -1 }).limit(limit).toArray();
  return json(rows.map(r => { const { updated_at: _u, ...rest } = out(r); return rest; }));
});
