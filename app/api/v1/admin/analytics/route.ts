import { ADMIN_ROLES } from "@/lib/server/auth";
import { analytics } from "@/lib/server/analytics";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(ADMIN_ROLES, async () => {
  const a = await analytics(), t = a.totals;
  return json({ generated_at: new Date().toISOString(), total_bookings: a.total, completed_bookings: a.completed, completion_rate: a.rate, active_assignments: a.active,
    captured_amount: t.gross_amount, refunded_amount: t.refunded_amount, net_amount: t.gross_amount - t.refunded_amount, gateway_fee_amount: t.gateway_fee_amount,
    gateway_tax_amount: t.gateway_tax_amount, estimated_settlement_amount: t.estimated_settlement_amount, pending_payment_count: t.pending_count,
    failed_payment_count: t.failed_count, failed_refund_count: t.failed_refund_count, booking_statuses: a.statuses });
});
