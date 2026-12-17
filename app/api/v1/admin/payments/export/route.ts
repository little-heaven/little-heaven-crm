import { ADMIN_ROLES } from "@/lib/server/auth";
import { paymentRows, settlementStatus, num } from "@/lib/server/finance";
import { guarded } from "@/lib/server/route";

// Spreadsheet-injection safe CSV: quote every field and neutralise formula prefixes.
const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : "");

export const GET = guarded(ADMIN_ROLES, async () => {
  const rows = (await paymentRows()).reverse();
  const header = ["payment_id", "booking_id", "parent", "service", "amount", "currency", "status", "refunded_amount", "pending_refunded_amount", "failed_refund_count", "gateway_fee_amount",
    "gateway_tax_amount", "estimated_settlement_amount", "settlement_status", "settled_net_amount", "settled_at", "provider_order_id", "provider_payment_id", "invoice_id", "created_at"];
  const lines = rows.map(({ payment: p, summary: s, settlement, fin, parent, service, invoice }) => [p._id, p.booking_id ?? "", parent?.display_name ?? "Unknown", service?.name ?? "",
    num(p.amount).toFixed(2), p.currency, p.status, s.processed.toFixed(2), s.pending.toFixed(2), s.failed, (fin?.gateway_fee_amount ?? 0).toFixed(2), (fin?.gateway_tax_amount ?? 0).toFixed(2),
    (fin?.estimated_settlement_amount ?? 0).toFixed(2), settlement ? settlementStatus(settlement, p) : "not_imported", settlement ? num(settlement.net_amount).toFixed(2) : "", settlement ? iso(settlement.settled_at) : "",
    p.provider_reference, p.provider_payment_id ?? "", invoice?._id ?? "", iso(p.created_at)].map(cell).join(","));
  return new Response([header.map(cell).join(","), ...lines].join("\r\n") + "\r\n", { headers: { "Content-Type": "text/csv", "Content-Disposition": "attachment; filename=little-heaven-payments.csv" } });
});
