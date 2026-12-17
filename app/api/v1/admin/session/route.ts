import { ADMIN_ROLES, requireRole } from "@/lib/server/auth";
import { one } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";

export const GET = handle(async (request: Request) => {
  const user = await requireRole(request, ADMIN_ROLES);
  const profile = await one<{ display_name: string }>("SELECT display_name FROM staff_profiles WHERE user_id = $1", [user.id]);
  const key = process.env.RAZORPAY_KEY_ID ?? "";
  return json({
    role: user.role.toLowerCase(),
    display_name: profile?.display_name ?? user.email ?? "Little Heaven Admin",
    environment: process.env.ENVIRONMENT ?? "development",
    payment_mode: key.startsWith("rzp_test_") ? "test" : key.startsWith("rzp_live_") ? "live" : "unconfigured",
  }, 200, { "Cache-Control": "no-store" });
});
