import { ADMIN_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { paymentTotals, settlementPayments, settlementStatus, num } from "@/lib/server/finance";
import { HttpError, json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

const dateParam = (value: string | null, key: string) => {
  if (!value) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) throw new HttpError(422, `${key} must be YYYY-MM-DD`);
  return value;
};

export const GET = guarded(ADMIN_ROLES, async (_u, request) => {
  const q = new URL(request.url).searchParams;
  const from = dateParam(q.get("from_date"), "from_date"), to = dateParam(q.get("to_date"), "to_date");
  if (from && to && from > to) throw new HttpError(400, "from_date must be on or before to_date");
  const totals = await paymentTotals(from, to);
  const rows = await (await col("payment_settlements")).find({}).sort({ settled_at: 1 }).toArray();
  const find = await settlementPayments(rows);
  let matched = 0, mismatched = 0, unmatched = 0, gross = 0, fee = 0, tax = 0, net = 0;
  for (const row of rows) {
    const d = row.settled_at instanceof Date ? row.settled_at.toISOString().slice(0, 10) : null;
    if ((from && (!d || d < from)) || (to && (!d || d > to))) continue;
    const status = settlementStatus(row, find(row));
    if (status === "matched") matched++; else if (status === "amount_mismatch") mismatched++; else unmatched++;
    gross += num(row.gross_amount); fee += num(row.fee_amount); tax += num(row.tax_amount); net += num(row.net_amount);
  }
  return json({ from_date: from ?? null, to_date: to ?? null, ...totals, currency: "INR",
    settlement_basis: "official provider settlement rows when imported; configured estimate otherwise",
    settlement_row_count: matched + mismatched + unmatched, settlement_matched_count: matched, settlement_amount_mismatch_count: mismatched,
    settlement_unmatched_count: unmatched, settled_gross_amount: gross, settled_fee_amount: fee, settled_tax_amount: tax, settled_net_amount: net });
});
