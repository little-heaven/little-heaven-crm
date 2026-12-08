// Exercise the actual production bundle using synthetic API responses only.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile, stat, mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";

const root = path.resolve("dist");
const evidence = path.resolve("../screenshots/admin-production-browser");
await mkdir(evidence, { recursive: true });
const configuration = JSON.parse(await readFile(path.join(root, "release-config.json"), "utf8"));
assert.equal(configuration.api_base_url, "/api/v1");
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    let file = path.resolve(root, "." + pathname);
    if (!file.startsWith(root + path.sep)) file = path.join(root, "index.html");
    if (!(await stat(file).catch(() => null))?.isFile()) {
      if (pathname.startsWith("/assets/")) { response.writeHead(404); response.end(); return; }
      file = path.join(root, "index.html");
    }
    const type = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json" }[path.extname(file)] || "application/octet-stream";
    response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
    response.end(await readFile(file));
  } catch { response.writeHead(500); response.end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const executable = process.env.LH_CHROME_PATH || (process.platform === "win32" ? "C:/Program Files/Google/Chrome/Application/chrome.exe" : chromium.executablePath());
let browser;
try {
  browser = await chromium.launch({ executablePath: executable, headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  // No requests to providers, real care records, fonts, or live backend.
  await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
  let role = "operations";
  let logouts = 0;
  let logins = 0;
  await page.route("**/api/v1/**", async route => {
    const pathname = new URL(route.request().url()).pathname;
    let data = [];
    if (pathname.endsWith("/auth/admin/token")) {
      const body = route.request().postDataJSON();
      assert.equal(body.mfa_code, "123456");
      logins += 1;
      data = { access_token: "test-browser-access", refresh_token: "test-browser-refresh", token_type: "bearer", expires_in: 900 };
    } else if (pathname.endsWith("/admin/session")) {
      data = { role, display_name: "Synthetic test operator", environment: "staging", payment_mode: "test" };
    } else if (pathname.endsWith("/auth/logout")) {
      assert.equal(route.request().postDataJSON().refresh_token, "test-browser-refresh");
      logouts += 1;
      return route.fulfill({ status: 204, body: "" });
    } else if (pathname.endsWith("/notifications/outbox")) {
      data = { queued_count: 0, failed_count: 0, due_count: 0, dead_lettered_count: 0, sent_count: 0, items: [] };
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(data) });
  });
  const signIn = async () => {
    await page.getByLabel("Email", { exact: true }).fill("operator@example.test");
    await page.getByLabel("Password", { exact: true }).fill("test-password");
    await page.getByLabel("Authenticator code", { exact: true }).fill("123456");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
  };
  await page.goto(origin + "/bookings");
  await page.getByRole("heading", { name: "Admin portal", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Enter development portal" }).count(), 0);
  await signIn();
  await page.getByRole("heading", { name: "Booking assignments", exact: true }).waitFor();
  await page.getByText("staging · Test payments", { exact: true }).waitFor();
  await page.getByRole("link", { name: "Bookings", exact: true }).waitFor();
  await page.screenshot({ path: path.join(evidence, "operations.png"), fullPage: true });
  await page.reload();
  await page.getByRole("heading", { name: "Booking assignments", exact: true }).waitFor();
  assert.equal(logins, 1);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
  assert.equal(logouts, 1);
  role = "finance";
  await page.goto(origin + "/families");
  await signIn();
  await page.getByRole("heading", { name: "Access restricted", exact: true }).waitFor();
  assert.equal(await page.getByRole("link", { name: "Employees", exact: true }).count(), 0);
  await page.getByRole("link", { name: "Payments", exact: true }).waitFor();
  await page.screenshot({ path: path.join(evidence, "finance-access.png"), fullPage: true });
  assert.deepEqual(pageErrors, []);
  console.log(JSON.stringify({ production_browser_smoke: "passed", production_login_mfa: true,
    deep_link: true, same_origin_api: true, persisted_session_reverified: true,
    sign_out_clears_browser: true, server_logout_called: true, finance_route_restricted: true,
    real_provider_calls: 0, real_records_modified: 0, page_errors: 0 }));
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
