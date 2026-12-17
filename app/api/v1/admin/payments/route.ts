import { ADMIN_ROLES } from "@/lib/server/auth";
import { paymentRows, settlementStatus, num } from "@/lib/server/finance";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(ADMIN_ROLES, async () => json((await paymentRows()).map(({ payment: p, summary: s, settlement, fin, parent, service, invoice }) => ({
  id: p._id, booking_id: p.booking_id ?? null, parent_name: parent?.display_name ?? "Unknown parent", service_name: service?.name ?? "Little Heaven service",
  amount: num(p.amount), currency: p.currency, status: p.status, provider_reference: p.provider_reference, provider_payment_id: p.provider_payment_id ?? null,
  invoice_id: invoice?._id ?? null, refunded_amount: s.processed, pending_refunded_amount: s.pending, pending_refund_id: s.pendingLocal?._id ?? null,
  failed_refund_count: s.failed, provider_fee_amount: p.provider_fee_amount != null ? num(p.provider_fee_amount) : null,
  provider_tax_amount: p.provider_tax_amount != null ? num(p.provider_tax_amount) : null, gateway_fee_amount: fin?.gateway_fee_amount ?? null,
  gateway_tax_amount: fin?.gateway_tax_amount ?? null, estimated_settlement_amount: fin?.estimated_settlement_amount ?? null,
  settlement_status: settlement ? settlementStatus(settlement, p) : "not_imported", settled_at: settlement?.settled_at ?? null,
  settled_net_amount: settlement ? num(settlement.net_amount) : null, created_at: p.created_at }))));
