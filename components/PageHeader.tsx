"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Leads", icon: "📋", exact: true },
  { href: "/catalogue", label: "Plans & Services", icon: "🏷️", exact: false },
  { href: "/settings", label: "Custom fields", icon: "⚙️", exact: false },
];

export default function PageHeader({ action }: { action?: React.ReactNode }) {
  const pathname = usePathname();
  const active = (t: (typeof TABS)[number]) => (t.exact ? pathname === t.href : pathname.startsWith(t.href));
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <header className="bg-[#0F172A] border-b border-slate-800 shadow-lg sticky top-0 z-50">
      <div className="max-w-[1600px] mx-auto px-6 flex items-center h-14 gap-6">
        <Link href="/" className="flex items-center gap-3 flex-shrink-0">
          <span className="text-white text-sm font-extrabold tracking-[0.18em]">LITTLE HEAVEN</span>
          <span className="text-slate-500 text-xs font-bold uppercase tracking-widest hidden md:block">CRM</span>
        </Link>
        <div className="w-px h-5 bg-slate-800 hidden md:block" />
        <nav className="flex items-center flex-1 overflow-x-auto">
          {TABS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className={`flex items-center gap-1.5 px-4 h-14 text-xs font-bold uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                active(t) ? "text-white border-[#2B70E4]" : "text-slate-400 border-transparent hover:text-slate-200 hover:border-slate-600"
              }`}
            >
              <span className="text-sm">{t.icon}</span>
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 flex-shrink-0">
          {action}
          <button onClick={logout} className="text-[11px] font-bold text-slate-500 hover:text-red-400 uppercase tracking-wider px-3 py-2 rounded-[5px] hover:bg-slate-800 transition-all">
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
