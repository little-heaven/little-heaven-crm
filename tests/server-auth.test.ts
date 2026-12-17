// @vitest-environment node
import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ session: null as unknown, user: null as unknown, inserted: [] as unknown[] }));
vi.mock("../lib/server/db", () => ({
  newId: () => "22222222-2222-2222-2222-222222222222",
  col: async (name: string) => ({
    insertOne: async (doc: unknown) => { state.inserted.push(doc); },
    findOne: async () => (name === "sessions" ? state.session : state.user),
  }),
}));

beforeEach(() => { vi.stubEnv("SECRET_KEY", "x".repeat(40)); state.session = null; state.user = null; state.inserted = []; });

it("issues an HS256 access token and stores only a refresh-token hash", async () => {
  const { createTokenPair, hashRefreshToken } = await import("../lib/server/auth");
  const tokens = await createTokenPair({ id: "11111111-1111-1111-1111-111111111111", role: "system_admin" }, "admin-web", "admin-web");
  const claims = JSON.parse(Buffer.from(tokens.access_token.split(".")[1], "base64url").toString());
  expect(claims).toMatchObject({ sub: "11111111-1111-1111-1111-111111111111", role: "system_admin", type: "access", sid: "22222222-2222-2222-2222-222222222222" });
  const stored = state.inserted[0] as { refresh_token_hash: string };
  expect(stored.refresh_token_hash).toBe(hashRefreshToken(tokens.refresh_token));
  expect(JSON.stringify(stored)).not.toContain(tokens.refresh_token);
});

it("rejects missing or forged bearer tokens, revoked sessions and wrong roles", async () => {
  const { requireRole, createTokenPair } = await import("../lib/server/auth");
  await expect(requireRole(new Request("http://x"), ["system_admin"])).rejects.toMatchObject({ status: 401 });
  await expect(requireRole(new Request("http://x", { headers: { authorization: "Bearer abc.def.ghi" } }), ["system_admin"])).rejects.toMatchObject({ status: 401 });
  const tokens = await createTokenPair({ id: "11111111-1111-1111-1111-111111111111", role: "finance" }, "d", null);
  const request = new Request("http://x", { headers: { authorization: `Bearer ${tokens.access_token}` } });
  await expect(requireRole(request, ["finance"])).rejects.toMatchObject({ status: 401 }); // no live session
  state.session = { _id: "s" }; state.user = { _id: "u", role: "finance", email: null, phone_number: "1" };
  await expect(requireRole(request, ["operations"])).rejects.toMatchObject({ status: 403 });
  await expect(requireRole(request, ["finance"])).resolves.toMatchObject({ role: "finance" });
});
