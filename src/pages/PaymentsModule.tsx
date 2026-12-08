import { ChangeEvent, useEffect, useState } from "react";
import { api, type AdminPayment } from "../api/client";
import { RefundReview } from "../components/RefundReview";

type SettlementCsvRow = {
  provider_settlement_id: string;
  provider_payment_id: string;
  gross_amount: number;
  fee_amount: number;
  tax_amount: number;
  net_amount: number;
  settled_at: string;
};

export function PaymentsModule() {
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [settlements, setSettlements] = useState<Awaited<ReturnType<typeof api.listPaymentSettlements>>>([]);
  const [reconciliation, setReconciliation] = useState<Awaited<ReturnType<typeof api.paymentReconciliation>> | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [refundingPaymentId, setRefundingPaymentId] = useState<string | null>(null);
  const [reviewPayment, setReviewPayment] = useState<AdminPayment | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [paymentRows, report, settlementRows] = await Promise.all([api.listPayments(), api.paymentReconciliation(), api.listPaymentSettlements()]);
      setPayments(paymentRows);
      setReconciliation(report);
      setSettlements(settlementRows);
      setMessage("");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Unable to load payments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const refund = (payment: AdminPayment) => {
    if (refundingPaymentId) return;
    setMessage("");
    setReviewPayment(payment);
  };

  const retryPendingRefund = async (payment: AdminPayment) => {
    if (refundingPaymentId || !payment.pending_refund_id) return;
    setRefundingPaymentId(payment.id);
    try {
      const result = await api.retryPendingRefund(payment.id);
      await load();
      setMessage(result?.refund_status === "failed"
        ? "Razorpay rejected the pending refund. Review the failure and retry if appropriate."
        : "Pending refund retry submitted to Razorpay.");
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Pending refund retry failed");
    } finally {
      setRefundingPaymentId(null);
    }
  };

  const importSettlementCsv = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const rows = parseSettlementCsv(await file.text());
      if (!rows.length) throw new Error("The settlement CSV contains no rows.");
      const result = await api.reconcilePaymentSettlements(rows);
      const counts = result.counts;
      setMessage(`Settlement import complete: ${counts.matched} matched, ${counts.amount_mismatch} amount mismatches, ${counts.unmatched} unmatched.`);
      await load();
    } catch (reason) {
      setMessage(reason instanceof Error ? reason.message : "Settlement import failed");
    }
  };

  const captured = payments.filter((payment) => payment.status === "succeeded");
  const refunded = payments.filter((payment) => payment.status === "refunded");
  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div><p className="text-xs font-semibold uppercase tracking-[.2em] text-rose-600">Finance operations</p><h1 className="mt-2 font-display text-3xl font-semibold text-ink">Payments</h1><p className="mt-1 max-w-3xl text-ink-soft">Review Razorpay payment states, reconcile settlement reports, and issue refunds for captured bookings.</p></div>
      <div className="flex flex-wrap gap-2"><label className="cursor-pointer rounded-xl bg-blue px-4 py-2 text-sm font-semibold text-white">Import settlement CSV<input type="file" accept=".csv,text/csv" onChange={(event) => void importSettlementCsv(event)} className="hidden" /></label><button onClick={() => void api.exportPayments().catch(reason => setMessage(reason instanceof Error ? reason.message : "Export failed. Please try again."))} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Export CSV</button><button onClick={() => void load()} className="rounded-xl border border-ink/15 px-4 py-2 text-sm font-semibold">Refresh payments</button></div>
    </div>
    <p className="text-xs text-ink-soft">Settlement CSV accepts the canonical columns (provider_settlement_id, provider_payment_id, gross_amount, fee_amount, tax_amount, net_amount, settled_at) and common Razorpay export labels such as Settlement ID, Payment ID, Gross, Fees, Tax, Net and Settlement Date.</p>
    {message && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{message}</div>}
    {reviewPayment && <RefundReview key={reviewPayment.id} payment={reviewPayment} onClose={() => setReviewPayment(null)} onRefresh={load} onSubmitted={async (resultMessage) => {
      setReviewPayment(null);
      await load();
      setMessage(resultMessage);
    }} />}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"><Metric label="Total payments" value={String(payments.length)} /><Metric label="Captured" value={String(captured.length)} /><Metric label="Refunded" value={String(refunded.length)} /><Metric label="Gateway fee + tax" value={reconciliation ? `₹${(reconciliation.gateway_fee_amount + reconciliation.gateway_tax_amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "—"} /><Metric label="Estimated settlement" value={reconciliation ? `₹${reconciliation.estimated_settlement_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}` : "—"} /><Metric label="Settlement matches" value={reconciliation ? `${reconciliation.settlement_matched_count}/${reconciliation.settlement_row_count}` : "—"} /></div>
    {reconciliation && <p className="text-xs text-ink-soft">{reconciliation.settlement_basis}. Pending: {reconciliation.pending_count} · Failed: {reconciliation.failed_count} · Mismatches: {reconciliation.settlement_amount_mismatch_count} · Unmatched: {reconciliation.settlement_unmatched_count}.</p>}
    <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><div className="overflow-x-auto">{loading ? <p className="p-8 text-center text-ink-soft">Loading payments…</p> : <table className="w-full min-w-[1160px] text-left text-sm"><thead className="border-b border-ink/10 text-ink-soft"><tr><th className="py-3">Payment</th><th>Family / service</th><th>Status</th><th>Amount</th><th>Settlement</th><th>Receipt</th><th>Date</th><th>Action</th></tr></thead><tbody className="divide-y divide-ink/10">{payments.map((payment) => { const reservedRefunded = payment.refunded_amount + payment.pending_refunded_amount; const fullyRefunded = reservedRefunded >= payment.amount; const refundAvailable = Math.max(0, payment.amount - reservedRefunded); return <tr key={payment.id}><td className="py-4"><p className="font-semibold text-ink">{payment.provider_payment_id || payment.provider_reference}</p><p className="text-xs text-ink-soft">Booking {payment.booking_id?.slice(0, 8).toUpperCase() || "—"}</p></td><td><p className="font-medium">{payment.parent_name}</p><p className="text-xs text-ink-soft">{payment.service_name}</p></td><td><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold text-blue">{payment.status}</span>{payment.refunded_amount > 0 && <p className="mt-1 text-xs text-rose-600">Refunded {payment.currency} {payment.refunded_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>}{payment.pending_refunded_amount > 0 && <p className="mt-1 text-xs text-amber-700">Refund pending {payment.currency} {payment.pending_refunded_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>}{payment.pending_refund_id && <p className="mt-1 text-xs text-amber-700">Retry available</p>}{payment.failed_refund_count > 0 && <p className="mt-1 text-xs text-rose-600">Refund failed ×{payment.failed_refund_count}</p>}</td><td className="font-semibold">{payment.currency} {payment.amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td><td className="text-xs text-ink-soft"><span className={payment.settlement_status === "matched" ? "font-semibold text-emerald-700" : payment.settlement_status === "amount_mismatch" ? "font-semibold text-rose-600" : ""}>{payment.settlement_status.replace("_", " ")}</span><br />{payment.settled_net_amount == null ? "Not imported" : `${payment.currency} ${payment.settled_net_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}<br />Fee + tax {payment.gateway_fee_amount == null ? "—" : `${payment.currency} ${(payment.gateway_fee_amount + (payment.gateway_tax_amount || 0)).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`}</td><td className="text-xs text-ink-soft">{payment.invoice_id ? `INV-${payment.invoice_id.slice(0, 8).toUpperCase()}` : "Pending"}</td><td className="text-ink-soft">{new Date(payment.created_at).toLocaleString("en-IN")}</td><td>{payment.pending_refund_id ? <button onClick={() => void retryPendingRefund(payment)} className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white">Retry refund</button> : payment.status === "succeeded" && refundAvailable > 0 ? <button onClick={() => void refund(payment)} className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white">Refund</button> : fullyRefunded && payment.status === "succeeded" ? <span className="text-xs text-amber-700">Awaiting provider</span> : <span className="text-xs text-ink-soft">No action</span>}</td></tr>; })}</tbody></table>}{!loading && !payments.length && <p className="p-8 text-center text-ink-soft">No gateway payments found.</p>}</div></section>
     <section className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft">
       <div className="flex items-center justify-between gap-3"><div><h2 className="font-display text-xl font-semibold text-ink">Imported settlement rows</h2><p className="text-sm text-ink-soft">Unknown and amount-mismatched rows stay visible for finance review.</p></div><span className="rounded-full bg-blue-soft px-3 py-1 text-xs font-semibold text-blue">{settlements.length} rows</span></div>
       <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="border-b border-ink/10 text-ink-soft"><tr><th className="py-3">Settlement</th><th>Provider payment</th><th>Status</th><th>Gross</th><th>Fees + tax</th><th>Net</th><th>Settled</th></tr></thead><tbody className="divide-y divide-ink/10">{settlements.map((row) => <tr key={row.id}><td className="py-3 font-medium">{row.provider_settlement_id}</td><td>{row.provider_payment_id}</td><td><span className={row.status === "matched" ? "font-semibold text-emerald-700" : row.status === "amount_mismatch" ? "font-semibold text-rose-600" : "font-semibold text-amber-700"}>{row.status.replace("_", " ")}</span>{row.expected_amount != null && row.status !== "matched" && <p className="text-xs text-ink-soft">Expected ₹{row.expected_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</p>}</td><td>₹{row.gross_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td><td>₹{(row.fee_amount + row.tax_amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td><td>₹{row.net_amount.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</td><td className="text-ink-soft">{new Date(row.settled_at).toLocaleString("en-IN")}</td></tr>)}</tbody></table>{!settlements.length && <p className="p-6 text-center text-ink-soft">No settlement rows imported yet.</p>}</div>
     </section>
   </div>;
}

function parseSettlementCsv(csv: string): SettlementCsvRow[] {
  const lines = csv.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("The settlement CSV must contain a header and at least one row.");
  const header = parseCsvLine(lines[0]).map(normalizeCsvHeader);
  const aliases: Record<keyof SettlementCsvRow, string[]> = {
    provider_settlement_id: ["provider_settlement_id", "settlement_id", "settlementid"],
    provider_payment_id: ["provider_payment_id", "payment_id", "paymentid", "transaction_id"],
    gross_amount: ["gross_amount", "gross", "transaction_amount"],
    fee_amount: ["fee_amount", "fee", "fees"],
    tax_amount: ["tax_amount", "tax", "gst"],
    net_amount: ["net_amount", "net", "settled_amount"],
    settled_at: ["settled_at", "settlement_date", "settled_date", "date"],
  };
  const positions = Object.fromEntries(
    Object.entries(aliases).map(([name, names]) => [name, names.map((alias) => header.indexOf(alias)).find((position) => position >= 0) ?? -1]),
  ) as Record<keyof SettlementCsvRow, number>;
  if (Object.values(positions).some((position) => position < 0)) {
    throw new Error("CSV must include settlement ID, payment ID, gross amount, fee, tax, net amount and settlement date columns.");
  }
  return lines.slice(1).map((line, index) => {
    const values = parseCsvLine(line);
    const value = (name: keyof SettlementCsvRow) => values[positions[name]]?.trim() || "";
    const row = { provider_settlement_id: value("provider_settlement_id"), provider_payment_id: value("provider_payment_id"), gross_amount: parseSettlementAmount(value("gross_amount")), fee_amount: parseSettlementAmount(value("fee_amount")), tax_amount: parseSettlementAmount(value("tax_amount")), net_amount: parseSettlementAmount(value("net_amount")), settled_at: value("settled_at") };
    if (!row.provider_settlement_id || !row.provider_payment_id || Object.values(row).slice(2).some((item) => typeof item === "number" ? !Number.isFinite(item) : !item)) throw new Error(`Invalid settlement row ${index + 2}.`);
    if (Number.isNaN(Date.parse(row.settled_at))) throw new Error(`Invalid settled_at on row ${index + 2}.`);
    return { ...row, settled_at: new Date(row.settled_at).toISOString() };
  });
}

function normalizeCsvHeader(value: string): string {
  return value.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function parseSettlementAmount(value: string): number {
  // Razorpay exports may quote INR values with thousands separators. Keep
  // parsing strict while accepting those display-only characters.
  const normalized = value.replace(/₹/g, "").replace(/\bINR\b/gi, "").replace(/,/g, "").trim();
  return Number(normalized);
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && line[index + 1] === '"' && quoted) { current += '"'; index += 1; continue; }
    if (character === '"') { quoted = !quoted; continue; }
    if (character === "," && !quoted) { values.push(current); current = ""; continue; }
    current += character;
  }
  values.push(current);
  return values;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl2 border border-ink/10 bg-white p-5 shadow-soft"><p className="text-sm text-ink-soft">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-ink">{value}</p></div>; }
