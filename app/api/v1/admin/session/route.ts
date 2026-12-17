import { ADMIN_ROLES } from "@/lib/server/auth";
import { col } from "@/lib/server/db";
import { json } from "@/lib/server/http";
import { guarded } from "@/lib/server/route";

export const GET = guarded(ADMIN_ROLES, async user => {
  const profile = await (await col("staff_profiles")).findOne({ user_id: user.id });
  const key = process.env.RAZORPAY_KEY_ID ?? "";
  return json({
    role: user.role,
    display_name: profile?.display_name ?? user.email ?? "Little Heaven Admin",
    environment: process.env.ENVIRONMENT ?? "development",
    payment_mode: key.startsWith("rzp_test_") ? "test" : key.startsWith("rzp_live_") ? "live" : "unconfigured",
  }, 200, { "Cache-Control": "no-store" });
});
