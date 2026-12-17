import { col } from "./db";
import { paymentTotals } from "./finance";

export async function analytics() {
  const bookings = await col("bookings");
  const [total, completed, active, rows, totals] = await Promise.all([bookings.countDocuments({}), bookings.countDocuments({ status: "completed" }),
    (await col("assignments")).countDocuments({ is_active: true }), bookings.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(), paymentTotals()]);
  return { total, completed, active, totals, statuses: Object.fromEntries(rows.map(r => [r._id, r.n])),
    rate: total ? Math.round((completed / total) * 1000) / 10 : 0 };
}
