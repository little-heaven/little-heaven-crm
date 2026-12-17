import { OPS_ROLES } from "@/lib/server/auth";
import { analytics } from "@/lib/server/analytics";
import { guarded } from "@/lib/server/route";

export const GET = guarded(OPS_ROLES, async () => {
  const a = await analytics(), t = a.totals;
  const csv = "metric,value\n" + [`total_bookings,${a.total}`, `completed_bookings,${a.completed}`, `completion_rate,${a.rate}`, `captured_amount,${t.gross_amount.toFixed(2)}`,
    `refunded_amount,${t.refunded_amount.toFixed(2)}`, `net_amount,${(t.gross_amount - t.refunded_amount).toFixed(2)}`, `gateway_fee_amount,${t.gateway_fee_amount.toFixed(2)}`,
    `gateway_tax_amount,${t.gateway_tax_amount.toFixed(2)}`, `estimated_settlement_amount,${t.estimated_settlement_amount.toFixed(2)}`, `pending_payment_count,${t.pending_count}`,
    `failed_payment_count,${t.failed_count}`, `failed_refund_count,${t.failed_refund_count}`].join("\n") + "\n";
  return new Response(csv, { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=little-heaven-analytics.csv" } });
});
