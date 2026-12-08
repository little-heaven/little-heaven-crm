import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import App from "../src/App";
import { ProductionLogin } from "../src/components/ProductionLogin";
import { adminLogin, AUTH_CHANGED_EVENT, getAdminSession, hasAuthToken, logoutAdmin } from "../src/api/client";

vi.mock("../src/api/client", async importOriginal => ({
  ...await importOriginal<typeof import("../src/api/client")>(),
  adminLogin: vi.fn(), getAdminSession: vi.fn(), hasAuthToken: vi.fn(), logoutAdmin: vi.fn(),
}));
vi.mock("../src/pages/Dashboard", () => ({ Dashboard: () => <h1>Care dashboard</h1> }));
vi.mock("../src/pages/OperationalModule", () => ({ OperationalModule: () => <h1>Finance workspace</h1> }));
const identity = { role: "operations" as const, display_name: "Test operator", environment: "staging", payment_mode: "test" as const };
beforeEach(() => {
  vi.stubEnv("PROD", true);
  vi.mocked(hasAuthToken).mockReturnValue(true);
  vi.mocked(getAdminSession).mockResolvedValue(identity);
});
const portal = (path = "/") => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);

it("requires six authenticator digits and submits with Enter", async () => {
  const user = userEvent.setup(); const onLogin = vi.fn(); vi.mocked(adminLogin).mockResolvedValue();
  render(<ProductionLogin onLogin={onLogin} />);
  await user.type(screen.getByLabelText("Email"), "operator@example.test");
  await user.type(screen.getByLabelText("Password"), "test-password");
  expect((screen.getByRole("button", { name: "Sign in" }) as HTMLButtonElement).disabled).toBe(true);
  await user.type(screen.getByLabelText("Authenticator code"), "123456{Enter}");
  await waitFor(() => expect(adminLogin).toHaveBeenCalledWith("operator@example.test", "test-password", "123456"));
  expect(onLogin).toHaveBeenCalledTimes(1);
});

it("verifies the session, shows Test Mode and exposes bookings and sign-out", async () => {
  portal();
  await screen.findByRole("heading", { name: "Care dashboard" });
  expect(screen.getByText(/Test payments/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Bookings" })).toBeTruthy();
  vi.mocked(logoutAdmin).mockImplementation(async () => {
    vi.mocked(hasAuthToken).mockReturnValue(false);
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign out" }));
  await screen.findByRole("heading", { name: "Admin portal" });
  expect(logoutAdmin).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("Care dashboard")).toBeNull();
});

it("sends finance to payments and hides operational navigation", async () => {
  vi.mocked(getAdminSession).mockResolvedValue({ ...identity, role: "finance" });
  portal(); await screen.findByRole("heading", { name: "Finance workspace" });
  expect(screen.getByRole("link", { name: "Payments" })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Families" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Employees" })).toBeNull();
});

it("blocks finance access when an operational URL is entered directly", async () => {
  vi.mocked(getAdminSession).mockResolvedValue({ ...identity, role: "finance" });
  portal("/families"); await screen.findByRole("heading", { name: "Access restricted" });
});

it("offers recovery without showing protected pages when session verification fails", async () => {
  vi.mocked(getAdminSession).mockRejectedValueOnce(new Error("Temporary connection problem"));
  portal(); await screen.findByRole("alert");
  expect(screen.queryByText("Care dashboard")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("heading", { name: "Care dashboard" });
});

it("gives a usable fallback for unknown URLs", async () => {
  portal("/missing-page"); await screen.findByRole("heading", { name: "Page not found" });
  expect(screen.getByRole("link", { name: "Back to workspace" })).toBeTruthy();
});
