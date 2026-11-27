"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useI18n, type Key } from "@/lib/i18n";
import { LanguagePicker } from "@/components/LanguagePicker";

type NavItem = { href: string; label: Key; icon: ReactNode };

const ICON = "h-5 w-5 shrink-0";

const NAV: NavItem[] = [
  {
    href: "/",
    label: "navHome",
    icon: (
      <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />
      </svg>
    ),
  },
  {
    href: "/kaam",
    label: "navWork",
    icon: (
      <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </svg>
    ),
  },
  {
    href: "/hisaab",
    label: "navDues",
    icon: (
      <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 19V5M4 19h16M8 15v-4M12 15V8M16 15v-6" />
      </svg>
    ),
  },
  {
    href: "/profile",
    label: "navProfile",
    icon: (
      <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    ),
  },
  {
    href: "/settings",
    label: "navSettings",
    icon: (
      <svg className={ICON} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
      </svg>
    ),
  },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      {/* Sidebar: shown from the tablet width up */}
      <aside className="hidden w-64 shrink-0 flex-col gap-8 border-r border-ink/10 bg-white/60 px-5 py-8 backdrop-blur md:sticky md:top-0 md:flex md:h-dvh lg:w-72">
        <Link href="/" className="flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-saffron to-saffron-deep text-lg font-bold text-white">ह</span>
          <span>
            <span className="block text-lg font-bold tracking-tight">{t("appName")}</span>
            <span className="block text-xs text-ink/55">{t("appTagline")}</span>
          </span>
        </Link>
        <nav aria-label={t("appName")} className="flex flex-col gap-1">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                  active ? "bg-ink text-white" : "text-ink/70 hover:bg-white"
                }`}
              >
                {item.icon}
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto">
          <LanguagePicker />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar: phones only (the sidebar carries the brand on wider screens) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-ink/5 bg-mist/90 px-5 py-4 backdrop-blur md:hidden">
          <Link href="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-saffron to-saffron-deep text-base font-bold text-white">ह</span>
            <span className="text-lg font-bold tracking-tight">{t("appName")}</span>
          </Link>
          <LanguagePicker />
        </header>

        <main className="mx-auto w-full max-w-md flex-1 px-5 pb-32 pt-6 md:max-w-3xl md:px-10 md:pb-16 md:pt-10 lg:max-w-5xl">
          {children}
        </main>

        <footer className="mx-auto w-full max-w-md px-5 pb-28 text-center text-xs text-ink/50 md:max-w-3xl md:px-10 md:pb-10 lg:max-w-5xl">
          <p>{t("footerNote")}</p>
          <p className="mt-2">
            <Link href="/settings" className="underline underline-offset-4 hover:text-ink">
              {t("footerLinks")}
            </Link>
          </p>
        </footer>

        {/* Bottom navigation: phones and small tablets */}
        <nav
          aria-label={t("appName")}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-white/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur md:hidden"
        >
          <ul className="mx-auto grid max-w-md grid-cols-5 gap-1">
            {NAV.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex flex-col items-center gap-1 rounded-2xl px-1 py-2 text-[11px] font-semibold transition ${
                      active ? "bg-ink text-white" : "text-ink/60"
                    }`}
                  >
                    {item.icon}
                    <span className="truncate">{t(item.label)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
