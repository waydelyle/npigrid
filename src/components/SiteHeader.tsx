"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const NAV_ITEMS = [
  { href: "/", label: "NPI Lookup" },
  { href: "/npi-luhn-validator", label: "Bulk Validator" },
  { href: "/taxonomy-codes", label: "Taxonomies" },
  { href: "/edi-835-viewer", label: "EDI 835 Viewer" },
  { href: "/edi-837-to-csv", label: "EDI 837 to CSV" },
  { href: "/carc-rarc-codes", label: "CARC / RARC" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return (
    <header className="no-print sticky top-0 z-40 border-t-2 border-b border-t-slate-900 border-b-slate-300/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link
          href="/"
          prefetch={false}
          className="group flex min-h-11 items-center gap-2.5 rounded-lg pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <span
            className="grid h-9 w-9 shrink-0 grid-cols-2 gap-[3px] rounded-md bg-slate-900 p-[7px]"
            aria-hidden="true"
          >
            <span className="rounded-[1px] bg-teal-400" />
            <span className="rounded-[1px] bg-slate-100" />
            <span className="rounded-[1px] bg-slate-100" />
            <span className="rounded-[1px] bg-teal-500" />
          </span>
          <span className="flex flex-col">
            <span className="text-base font-extrabold tracking-tight text-slate-900 leading-none">
              NPIGrid
            </span>
            <span className="mt-0.5 font-mono text-[10px] font-medium tracking-wider uppercase text-slate-500">
              NPPES · EDI Clearinghouse Desk
            </span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={`relative inline-flex min-h-11 items-center rounded-md px-3 text-[13.5px] font-semibold transition-colors ${
                  active
                    ? "text-slate-950 after:absolute after:inset-x-3 after:-bottom-[11px] after:h-[3px] after:bg-teal-600"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <Link
            href="/privacy"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-teal-700/35 bg-white px-3 font-mono text-[11px] font-semibold tracking-[0.08em] uppercase text-teal-900 transition-colors hover:bg-teal-50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            Zero-Upload EDI
          </Link>
        </div>

        {/* Mobile menu trigger */}
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden"
        >
          <div className="grid grid-cols-1 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-between rounded-md px-3.5 text-sm font-semibold ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                      Active
                    </span>
                  )}
                </Link>
              );
            })}
            <div className="mt-2 flex flex-wrap gap-2 border-t border-slate-100 pt-2.5">
              <Link
                href="/methodology"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Methodology
              </Link>
              <Link
                href="/privacy"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-teal-800 hover:bg-teal-50"
              >
                HIPAA Privacy
              </Link>
              <Link
                href="/contact"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-h-11 items-center rounded-lg px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Contact
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
