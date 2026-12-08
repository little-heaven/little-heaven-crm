import { FormEvent, useEffect, useRef, useState } from "react";
import { api, type AdminPayment, type RefundQuote, type RefundReview as Review } from "../api/client";

type Props = {
  payment: AdminPayment;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onSubmitted: (message: string) => Promise<void>;
};

export function RefundReview({ payment, onClose, onRefresh, onSubmitted }: Props) {
  const [scenario, setScenario] = useState<Review["scenario"]>("after_care");
  const [requestedAt, setRequestedAt] = useState("");
  const [actualCosts, setActualCosts] = useState("0");
  const [completedCare, setCompletedCare] = useState("");
  const [otherCosts, setOtherCosts] = useState("0");
  const [disclosed, setDisclosed] = useState(false);
  const [affectedAmount, setAffectedAmount] = useState("");
  const [exceptionAmount, setExceptionAmount] = useState("");
  const [note, setNote] = useState("");
  const [preview, setPreview] = useState<{ review: Review; quote: RefundQuote } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const approvalKey = useRef<{ storageKey: string; key: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const money = (value: string) => `${payment.currency} ${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fieldStyle = "mt-1 w-full rounded-xl border border-ink/20 px-3 py-2 text-ink";

  useEffect(() => {
    heading.current?.focus();
    heading.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, []);

  const review = (): Review => {
    const common = { scenario, review_note: note.trim() };
    switch (scenario) {
      case "before_care":
        return { ...common, requested_at: new Date(requestedAt).toISOString(), actual_cancellation_costs: actualCosts };
      case "after_care":
        return { ...common, completed_care_amount: completedCare, non_recoverable_costs: otherCosts, costs_previously_disclosed: disclosed };
      case "undelivered":
        return { ...common, affected_service_amount: affectedAmount };
      case "exception":
        return { ...common, approved_exception_amount: exceptionAmount };
    }
  };

  const calculate = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true); setError(""); setPreview(null);
    try {
      const inputs = review();
      const quote = await api.quoteRefund(payment.id, inputs);
      setPreview({ review: inputs, quote });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to review refund");
    } finally {
      inFlight.current = false; setBusy(false);
    }
  };

  const submit = async () => {
    if (inFlight.current || !preview || Number(preview.quote.refund_amount) <= 0) return;
    inFlight.current = true;
    setBusy(true); setError("");
    const amount = preview.quote.refund_amount;
    const storageKey = `little-heaven-refund:${payment.id}:${Number(amount).toFixed(2)}`;
    if (approvalKey.current?.storageKey !== storageKey) {
      let stored: string | null = null;
      try { stored = window.sessionStorage.getItem(storageKey); } catch { /* Storage can be unavailable. */ }
      approvalKey.current = { storageKey, key: stored || `admin-refund-${payment.id}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}` };
      try { window.sessionStorage.setItem(storageKey, approvalKey.current.key); } catch { /* Keep the key in memory. */ }
    }
    try {
      const result = await api.refundPayment(payment.id, {
        amount,
        reason: preview.review.review_note,
        idempotency_key: approvalKey.current.key,
        review: preview.review,
      });
      try { window.sessionStorage.removeItem(storageKey); } catch { /* The server intent is durable. */ }
      await onSubmitted(result.refund_status === "failed"
        ? "Razorpay rejected the refund. Review the failure before trying again."
        : result.refund_status === "pending"
          ? "Refund submitted and pending with Razorpay. The parent receipt shows the pending amount."
          : "Refund processed by Razorpay and recorded on the parent receipt. Bank crediting times are separate.");
    } catch (reason) {
      setError(`${reason instanceof Error ? reason.message : "Refund could not be completed"} Payment records have been refreshed; use Retry refund if a pending attempt is shown.`);
      setPreview(null);
      await onRefresh();
    } finally {
      inFlight.current = false; setBusy(false);
    }
  };

  return <section aria-labelledby="refund-review-heading" className="rounded-2xl border border-rose-200 bg-white p-6 shadow-soft">
    <div className="flex items-start justify-between gap-4">
      <div><h2 id="refund-review-heading" ref={heading} tabIndex={-1} className="font-display text-2xl font-semibold text-ink">Review refund</h2>
        <p className="mt-1 text-sm text-ink-soft">{payment.parent_name} · {payment.service_name} · Paid {money(String(payment.amount))}</p></div>
      <button disabled={busy} onClick={onClose} className="rounded-lg border border-ink/20 px-3 py-2 text-sm disabled:opacity-50">Close review</button>
    </div>
    <p className="mt-4 text-sm text-ink-soft">Completed-care values stay under manual review. Verify the agreed charges and supporting records; no daily or visit rate is inferred. Record amounts against this payment only. Refunds do not change the booking schedule or status.</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <form onSubmit={(event) => void calculate(event)} onChange={() => { setPreview(null); setError(""); }} className="mt-5">
      <fieldset disabled={busy} className="space-y-4 disabled:opacity-60">
        <label className="block text-sm font-medium">Reason for refund<select className={fieldStyle} value={scenario} onChange={(event) => setScenario(event.target.value as Review["scenario"])}>
          <option value="after_care">Unused services after care starts — manual review</option>
          <option value="before_care">Parent cancellation before the first scheduled visit</option>
          <option value="undelivered">Agreed service unavailable, with no suitable alternative</option>
          <option value="exception">Medical or other exceptional circumstances — manual review</option>
        </select></label>
        {scenario === "before_care" && <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">Cancellation request received (your local time)<input required type="datetime-local" value={requestedAt} onChange={(event) => setRequestedAt(event.target.value)} className={fieldStyle} /></label>
          <label className="block text-sm font-medium">Actual cancellation costs ({payment.currency})<input required min="0" step="0.01" type="number" value={actualCosts} onChange={(event) => setActualCosts(event.target.value)} className={fieldStyle} /></label>
          <p className="text-sm text-ink-soft sm:col-span-2">At least 24 hours: 100% refund. Within 24 hours: verified actual costs capped at 10%. Zero costs means no cancellation fee. Confirm that care had not begun when the request was received.</p>
        </div>}
        {scenario === "after_care" && <>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium">Manually reviewed completed-care value ({payment.currency})<input required min="0" max={payment.amount} step="0.01" type="number" value={completedCare} onChange={(event) => setCompletedCare(event.target.value)} className={fieldStyle} /></label>
            <label className="block text-sm font-medium">Reasonable non-recoverable costs ({payment.currency})<input required min="0" max={payment.amount} step="0.01" type="number" value={otherCosts} onChange={(event) => setOtherCosts(event.target.value)} className={fieldStyle} /></label>
          </div>
          {Number(otherCosts) > 0 && <label className="flex items-start gap-3 text-sm"><input required type="checkbox" checked={disclosed} onChange={(event) => setDisclosed(event.target.checked)} className="mt-1" />These non-recoverable costs were disclosed to the parent before booking confirmation.</label>}
        </>}
        {scenario === "undelivered" && <label className="block text-sm font-medium">Total value of affected undelivered services ({payment.currency})<input required min="0" max={payment.amount} step="0.01" type="number" value={affectedAmount} onChange={(event) => setAffectedAmount(event.target.value)} className={fieldStyle} /><span className="mt-1 block font-normal text-ink-soft">Include amounts already refunded for these services. No fee is deducted from this value.</span></label>}
        {scenario === "exception" && <label className="block text-sm font-medium">Manually approved total refund eligibility ({payment.currency})<input required min="0" max={payment.amount} step="0.01" type="number" value={exceptionAmount} onChange={(event) => setExceptionAmount(event.target.value)} className={fieldStyle} /><span className="mt-1 block font-normal text-ink-soft">Include any previous refunds. Explain the exception and any waived charges below.</span></label>}
        <label className="block text-sm font-medium">Review reason and supporting record references<textarea required minLength={10} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} rows={3} className={fieldStyle} placeholder="Explain the agreed care valuation, verified costs or exception. Use record references; omit payment credentials." /></label>
        <button type="submit" className="rounded-xl bg-blue px-4 py-3 text-sm font-semibold text-white">{busy ? "Working…" : "Preview refund breakdown"}</button>
      </fieldset>
    </form>
    {preview && <div aria-live="polite" className="mt-5 rounded-xl border border-ink/10 bg-rose-50 p-5">
      <p className="text-sm text-ink-soft">{preview.quote.explanation}</p>
      <dl className="mt-4 space-y-2 text-sm">
        {([ ["Captured payment", preview.quote.paid_amount], ["Completed care", preview.quote.completed_care_amount], ["Cancellation charge", preview.quote.cancellation_charge], ["Disclosed non-recoverable costs", preview.quote.non_recoverable_costs], ["Total refund eligibility", preview.quote.eligible_refund_amount], ["Already processed", preview.quote.processed_refund_amount], ["Pending with provider", preview.quote.pending_refund_amount], ["Additional refund to submit", preview.quote.refund_amount] ]).map(([label, amount]) => <div key={label} className="flex flex-wrap justify-between gap-3"><dt>{label}</dt><dd className="font-semibold">{money(amount)}</dd></div>)}
      </dl>
      <p className="mt-4 text-xs text-ink-soft">Approved refunds are initiated within seven business days to the original payment method wherever possible. Submitting here sends the approved amount to Razorpay; bank crediting times are separate.</p>
      <button disabled={busy || Number(preview.quote.refund_amount) <= 0} onClick={() => void submit()} className="mt-4 rounded-xl bg-rose-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Submitting…" : `Approve & submit ${money(preview.quote.refund_amount)} refund`}</button>
    </div>}
  </section>;
}
