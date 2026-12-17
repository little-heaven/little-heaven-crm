import { ADMIN_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { settlementPayments, settlementStatus, num } from "@/lib/server/finance";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(ADMIN_ROLES, async (_u, request) => {
  const n = Number(new URL(request.url).searchParams.get("limit") ?? 500);
  const limit = Math.max(1, Math.min(Number.isFinite(n) ? Math.floor(n) : 500, 2000));
  const rows = await (await col("payment_settlements")).find({}).sort({ settled_at: -1 }).limit(limit).toArray();
  const find = await settlementPayments(rows);
  return json(rows.map(r => { const p = find(r);
    return { id: r._id, provider_settlement_id: r.provider_settlement_id, provider_payment_id: r.provider_payment_id, payment_id: p?._id ?? r.payment_id ?? null,
      gross_amount: num(r.gross_amount), fee_amount: num(r.fee_amount), tax_amount: num(r.tax_amount), net_amount: num(r.net_amount), settled_at: r.settled_at,
      status: settlementStatus(r, p), expected_amount: p ? num(p.amount) : null }; }));
});
