import { byId, col, type Doc } from "./db";

const r2 = (n: number) => Math.round(n * 100) / 100;
export const num = (v: unknown) => Number(v ?? 0);

export function financials(payment: Doc, refunded: number) {
  const gross = num(payment.amount);
  const fee = payment.provider_fee_amount != null ? num(payment.provider_fee_amount) : gross * Number(process.env.RAZORPAY_FEE_PERCENT ?? 2) / 100;
  const tax = payment.provider_tax_amount != null ? num(payment.provider_tax_amount) : fee * Number(process.env.RAZORPAY_FEE_GST_PERCENT ?? 18) / 100;
  return { gross_amount: gross, refunded_amount: refunded, gateway_fee_amount: fee, gateway_tax_amount: tax, estimated_settlement_amount: gross - refunded - fee - tax };
}
export const captured = (p: Doc) => ["succeeded", "refunded"].includes(p.status);

export type RefundSummary = { reserved: number; processed: number; pending: number; failed: number; pendingLocal: Doc | null };
export async function refundSummaries(paymentIds: string[]): Promise<Map<string, RefundSummary>> {
  const refunds = await (await col("refunds")).find({ payment_id: { $in: paymentIds } }).sort({ created_at: 1 }).toArray();
  const map = new Map<string, RefundSummary>();
  for (const id of paymentIds) map.set(id, { reserved: 0, processed: 0, pending: 0, failed: 0, pendingLocal: null });
  for (const r of refunds) {
    const s = map.get(r.payment_id)!; const status = r.status ?? "processed";
    if (status === "processed") s.processed += num(r.amount);
    if (status === "pending") { s.pending += num(r.amount);
      if (!s.pendingLocal && String(r.provider_reference ?? "").startsWith("pending:") && r.idempotency_key) s.pendingLocal = r; }
    if (status === "failed") s.failed += 1;
  }
  for (const s of map.values()) s.reserved = s.processed + s.pending;
  return map;
}

export function settlementStatus(row: Doc, payment: Doc | undefined | null): string {
  if (!payment) return "unmatched";
  return r2(num(payment.amount)) === r2(num(row.gross_amount)) ? "matched" : "amount_mismatch";
}
/** Settlement rows may be imported before the payment exists; re-link by provider payment id. */
export async function settlementPayments(rows: Doc[]) {
  const direct = await byId("payments", rows.map(r => r.payment_id));
  const providerIds = rows.filter(r => !direct.has(r.payment_id) && r.provider_payment_id).map(r => r.provider_payment_id);
  const byProvider = new Map((await (await col("payments")).find({ provider_payment_id: { $in: providerIds } }).toArray()).map(p => [p.provider_payment_id, p]));
  return (row: Doc) => direct.get(row.payment_id) ?? byProvider.get(row.provider_payment_id) ?? null;
}

export async function paymentTotals(from?: string, to?: string) {
  const all = await (await col("payments")).find({}).sort({ created_at: 1 }).toArray();
  const inRange = all.filter(p => { const d = p.created_at instanceof Date ? p.created_at.toISOString().slice(0, 10) : null;
    return !(from && (!d || d < from)) && !(to && (!d || d > to)); });
  const summaries = await refundSummaries(inRange.map(p => p._id as unknown as string));
  const t = { payment_count: inRange.length, captured_count: 0, pending_count: 0, failed_count: 0, failed_refund_count: 0, gross_amount: 0, refunded_amount: 0,
    gateway_fee_amount: 0, gateway_tax_amount: 0, estimated_settlement_amount: 0 };
  for (const p of inRange) {
    const s = summaries.get(p._id as unknown as string)!;
    t.failed_refund_count += s.failed;
    if (captured(p)) { t.captured_count++; const f = financials(p, s.processed);
      t.gross_amount += f.gross_amount; t.refunded_amount += f.refunded_amount; t.gateway_fee_amount += f.gateway_fee_amount;
      t.gateway_tax_amount += f.gateway_tax_amount; t.estimated_settlement_amount += f.estimated_settlement_amount; }
    else if (p.status === "pending") t.pending_count++; else if (p.status === "failed") t.failed_count++;
  }
  return t;
}

export async function paymentRows() {
  const payments = await (await col("payments")).find({}).sort({ created_at: -1 }).toArray();
  const ids = payments.map(p => p._id as unknown as string);
  const [parents, bookings, summaries, invoices, settlements] = await Promise.all([byId("parents", payments.map(p => p.parent_id)), byId("bookings", payments.map(p => p.booking_id)),
    refundSummaries(ids), (await col("invoices")).find({ payment_id: { $in: ids } }).toArray(),
    (await col("payment_settlements")).find({ $or: [{ payment_id: { $in: ids } }, { provider_payment_id: { $in: payments.map(p => p.provider_payment_id).filter(Boolean) } }] }).sort({ settled_at: -1 }).toArray()]);
  const services = await byId("services", [...bookings.values()].map(b => b.service_id));
  return payments.map(p => {
    const s = summaries.get(p._id as unknown as string)!;
    const settlement = settlements.find(x => x.payment_id === p._id || (p.provider_payment_id && x.provider_payment_id === p.provider_payment_id));
    const f = captured(p) ? financials(p, s.processed) : null;
    return { payment: p, summary: s, settlement, fin: f, parent: parents.get(p.parent_id), service: services.get(bookings.get(p.booking_id)?.service_id), invoice: invoices.find(i => i.payment_id === p._id) };
  });
}
export { r2 };
