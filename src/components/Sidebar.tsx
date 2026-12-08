import { NavLink } from "react-router-dom";

/**
 * Primary modules per Handoff §2.3. Domain-specific modules are routed to
 * their live API-backed pages; read-only operational feeds intentionally show
 * an empty state when the database has no records.
 */
const MODULES = [
  "Dashboard",
  "Bookings",
  "Families",
  "Babies",
  "Employees",
  "Services",
  "Scheduling",
  "Live Operations",
  "Parent Wellbeing",
  "Wellbeing Insights",
  "Milestone Reviews",
  "Care Observations",
  "Booking Feedback",
  "Consultations",
  "Home Cameras",
  "Subscriptions",
  "Loyalty",
  "Referrals",
  "Payments",
  "Analytics",
  "Content",
  "Incidents",
  "Consent",
  "Account Deletion",
  "Audit Logs",
  "Settings",
];

const ROUTE_BY_MODULE: Record<string, string> = {
  Dashboard: "/",
  Families: "/families",
  Babies: "/babies",
  Bookings: "/bookings",
  Employees: "/employees",
  Services: "/services",
  Scheduling: "/scheduling",
  "Parent Wellbeing": "/wellbeing",
  "Wellbeing Insights": "/wellbeing/insights",
  "Live Operations": "/operations/live-operations",
  "Milestone Reviews": "/operations/milestone-reviews",
  "Care Observations": "/operations/observations",
  "Booking Feedback": "/operations/feedback",
  Consultations: "/operations/consultations",
  "Home Cameras": "/operations/home-cameras",
  Subscriptions: "/operations/subscriptions",
  Loyalty: "/operations/loyalty",
  Referrals: "/operations/referrals",
  Payments: "/operations/payments",
  Analytics: "/operations/analytics",
  Content: "/operations/content",
  Incidents: "/operations/incidents",
  Consent: "/operations/consent",
  "Account Deletion": "/operations/account-deletion",
  "Audit Logs": "/operations/audit-logs",
  Settings: "/operations/settings",
};

export function Sidebar({ financeOnly = false }: { financeOnly?: boolean }) {
  return (
    <aside className="sticky top-0 flex h-screen w-64 flex-shrink-0 flex-col border-r border-ink/10 bg-white">
      <div className="px-6 py-7">
        <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-100 font-display font-bold text-rose-600">LH</div>
        <p className="mt-3 font-display text-lg font-semibold tracking-tight text-ink">Little Heaven</p>
        <p className="text-xs text-ink-soft">Admin operations</p>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-6" aria-label="Primary">
        {MODULES.filter(name => !financeOnly || name === "Payments" || name === "Analytics").map((moduleName) => {
          const route = ROUTE_BY_MODULE[moduleName];

          if (!route) {
            return (
              <div
                key={moduleName}
                className="touch-target flex items-center rounded-lg px-3 py-2 text-sm text-ink-soft/50"
                title="Not yet built in this scaffold"
              >
                {moduleName}
              </div>
            );
          }

          return (
            <NavLink
              key={moduleName}
              to={route}
              end={route === "/"}
              className={({ isActive }) =>
                `touch-target flex items-center rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-soft text-blue"
                    : "text-ink hover:bg-cream"
                }`
              }
            >
              {moduleName}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
