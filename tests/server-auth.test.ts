// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

const rows = vi.hoisted(() => ({ session: null as unknown }));
vi.mock("../lib/server/db", () => ({ one: vi.fn(async () => rows.session), query: vi.fn(), transaction: vi.fn() }));

beforeEach(() => { vi.stubEnv("SECRET_KEY", "x".repeat(40)); rows.session = null; });

const run = vi.fn(async () => []);

it("issues an HS256 access token with the backend's claims", async () => {
  const { createTokenPair } = await import("../lib/server/auth");
  const tokens = await createTokenPair(run, { id: "11111111-1111-1111-1111-111111111111", role: "SYSTEM_ADMIN" }, "admin-web", "admin-web");
  const claims = JSON.parse(Buffer.from(tokens.access_token.split(".")[1], "base64url").toString());
  expect(claims).toMatchObject({ sub: "11111111-1111-1111-1111-111111111111", role: "system_admin", type: "access" });
  expect(claims.sid).toBeTruthy();
  expect(tokens.refresh_token.length).toBeGreaterThan(40);
  expect(String(run.mock.calls[0][0])).toContain("INSERT INTO sessions");
});

it("rejects missing or forged bearer tokens and wrong roles", async () => {
  const { requireRole, createTokenPair } = await import("../lib/server/auth");
  await expect(requireRole(new Request("http://x"), ["SYSTEM_ADMIN"])).rejects.toMatchObject({ status: 401 });
  await expect(requireRole(new Request("http://x", { headers: { authorization: "Bearer abc.def.ghi" } }), ["SYSTEM_ADMIN"])).rejects.toMatchObject({ status: 401 });
  const tokens = await createTokenPair(run, { id: "11111111-1111-1111-1111-111111111111", role: "FINANCE" }, "d", null);
  const request = new Request("http://x", { headers: { authorization: `Bearer ${tokens.access_token}` } });
  rows.session = null; // revoked/expired/unknown session
  await expect(requireRole(request, ["FINANCE"])).rejects.toMatchObject({ status: 401 });
  rows.session = { id: "u", role: "FINANCE", email: null, phone_number: "1" };
  await expect(requireRole(request, ["OPERATIONS"])).rejects.toMatchObject({ status: 403 });
  await expect(requireRole(request, ["FINANCE"])).resolves.toMatchObject({ role: "FINANCE" });
});
