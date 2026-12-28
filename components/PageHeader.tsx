"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

const TABS = [
  { href: "/", label: "Leads", exact: true },
  { href: "/catalogue", label: "Plans & Services", exact: false },
];
const TOOLS = [{ href: "/traffic", label: "Traffic", text: "Website visits and sources" }];

export default function PageHeader({ action }: { action?: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const active = (t: (typeof TABS)[number]) => (t.exact ? pathname === t.href : pathname.startsWith(t.href));
  const inTools = TOOLS.some((t) => pathname.startsWith(t.href));
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);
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
              className={`flex items-center px-4 h-14 text-xs font-bold uppercase tracking-wider transition-all border-b-2 whitespace-nowrap ${
                active(t) ? "text-white border-[#2B70E4]" : "text-slate-400 border-transparent hover:text-slate-200 hover:border-slate-600"
              }`}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 flex-shrink-0">
          {action}
          <div className="relative" ref={box}>
            <button
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider px-3.5 py-2 rounded-[5px] border transition-all ${
                inTools || open ? "text-white border-slate-500 bg-slate-800" : "text-slate-300 border-slate-700 hover:text-white hover:border-slate-500"
              }`}
            >
              Control Center
              <svg width="10" height="10" viewBox="0 0 10 10" fill="none" className={`transition-transform ${open ? "rotate-180" : ""}`}><path d="M2 3.5 5 6.5 8 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            {open && (
              <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border border-gray-200 shadow-xl overflow-hidden">
                {TOOLS.map((t) => (
                  <Link key={t.href} href={t.href} onClick={() => setOpen(false)} className={`block px-4 py-3 hover:bg-gray-50 ${pathname.startsWith(t.href) ? "bg-blue-50/60" : ""}`}>
                    <span className="block text-sm font-bold text-gray-900">{t.label}</span>
                    <span className="block text-xs text-gray-500">{t.text}</span>
                  </Link>
                ))}
                <div className="border-t border-gray-100" />
                <button onClick={logout} className="w-full text-left px-4 py-3 text-sm font-bold text-red-600 hover:bg-red-50">Logout</button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
