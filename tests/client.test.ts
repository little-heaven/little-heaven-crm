import { beforeEach, expect, it, vi } from "vitest";
import { waitFor } from "@testing-library/react";

const tokens = (suffix: string) => ({ access_token: `access-${suffix}`, refresh_token: `refresh-${suffix}`, expires_in: 900, token_type: "bearer" });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const deferred = <T,>() => { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { promise, resolve }; };

beforeEach(() => { vi.resetModules(); sessionStorage.clear(); vi.stubEnv("PROD", true); vi.stubEnv("VITE_API_BASE_URL", "/api/v1"); });

async function signedIn() {
  const fetcher = vi.fn().mockResolvedValue(json(tokens("first")));
  vi.stubGlobal("fetch", fetcher);
  const client = await import("../src/api/client");
  await client.adminLogin("operator@example.test", "test-password", "123456");
  fetcher.mockReset();
  return { client, fetcher };
}

it("coalesces simultaneous expired requests into one rotating refresh", async () => {
  const { client, fetcher } = await signedIn();
  let refreshed = false;
  fetcher.mockImplementation(async (url: string, init: RequestInit) => {
    if (url.endsWith("/refresh")) { refreshed = true; return json(tokens("next")); }
    const access = new Headers(init.headers).get("Authorization");
    return access === "Bearer access-next" ? json([]) : json({}, 401);
  });
  await Promise.all([client.api.listPayments(), client.api.listPayments()]);
  expect(refreshed).toBe(true);
  expect(fetcher.mock.calls.filter(([url]) => url.endsWith("/refresh"))).toHaveLength(1);
  expect(sessionStorage.getItem("little-heaven-admin-refresh-token")).toBe("refresh-next");
});

it("revokes the server session and never resurrects a late refresh after sign-out", async () => {
  const { client, fetcher } = await signedIn();
  const refresh = deferred<Response>();
  fetcher.mockImplementation((url: string) => url.endsWith("/refresh") ? refresh.promise : Promise.resolve(url.endsWith("/logout") ? new Response(null, { status: 204 }) : json({}, 401)));
  const pending = client.api.listPayments().catch(error => error);
  await waitFor(() => expect(fetcher.mock.calls.some(([url]) => url.endsWith("/refresh"))).toBe(true));
  await client.logoutAdmin();
  const logout = fetcher.mock.calls.find(([url]) => url.endsWith("/logout"))!;
  expect(JSON.parse(logout[1].body as string)).toEqual({ refresh_token: "refresh-first", device_id: "admin-web" });
  refresh.resolve(json(tokens("late")));
  expect(await pending).toBeInstanceOf(Error);
  expect(client.hasAuthToken()).toBe(false);
  expect(sessionStorage.getItem("little-heaven-admin-refresh-token")).toBeNull();
});

it("does not let an old request clear a newer account's session", async () => {
  const { client, fetcher } = await signedIn();
  const previous = deferred<Response>();
  fetcher.mockImplementation((url: string) => url.endsWith("/admin/token") ? Promise.resolve(json(tokens("second"))) : previous.promise);
  const pending = client.api.listPayments().catch(error => error);
  await client.adminLogin("another@example.test", "test-password", "123456");
  previous.resolve(json({}, 401));
  expect(await pending).toBeInstanceOf(Error);
  expect(sessionStorage.getItem("little-heaven-admin-token")).toBe("access-second");
});

it("keeps a session recoverable during a temporary refresh outage", async () => {
  const { client, fetcher } = await signedIn();
  fetcher.mockImplementation((url: string) => Promise.resolve(json({}, url.endsWith("/refresh") ? 503 : 401)));
  await expect(client.api.listPayments()).rejects.toThrow("temporarily unavailable");
  expect(client.hasAuthToken()).toBe(true);
});

it("clears rejected refresh credentials and notifies the app", async () => {
  const { client, fetcher } = await signedIn();
  const listener = vi.fn(); window.addEventListener(client.AUTH_CHANGED_EVENT, listener);
  try {
    fetcher.mockImplementation(() => Promise.resolve(json({}, 401)));
    await expect(client.api.listPayments()).rejects.toThrow("session expired");
    expect(listener).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("little-heaven-admin-token")).toBeNull();
  } finally { window.removeEventListener(client.AUTH_CHANGED_EVENT, listener); }
});

it("does not display validation inputs or backend tracebacks", async () => {
  const { client, fetcher } = await signedIn();
  fetcher.mockImplementation(() => Promise.resolve(json({ detail: [{ msg: "Invalid code", input: "test-secret-password" }] }, 422)));
  await expect(client.adminLogin("operator@example.test", "test-secret-password", "123456")).rejects.toThrow(/^Invalid code$/);
  fetcher.mockImplementation(() => Promise.resolve(json({ detail: "private-database-traceback" }, 500)));
  await expect(client.api.listPayments()).rejects.toThrow(/^The service is temporarily unavailable/);
});

it("clears browser credentials even if server sign-out is unavailable", async () => {
  const { client, fetcher } = await signedIn();
  fetcher.mockRejectedValue(new TypeError("Failed to fetch"));
  await expect(client.logoutAdmin()).rejects.toThrow("Unable to reach");
  expect(client.hasAuthToken()).toBe(false);
});

it("rejects the development bridge in hosted builds", async () => {
  const { client, fetcher } = await signedIn();
  await expect(client.developmentLogin("+10000000000")).rejects.toThrow("disabled");
  expect(fetcher).not.toHaveBeenCalled();
});
