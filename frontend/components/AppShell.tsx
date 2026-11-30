"use client";

// App frame. Desktop: an ink sidebar with the worker's avatar at its foot (their identity is always
// in view). Phone: a slim top bar and a bottom bar with the talk key in the middle.
// The Avatar Studio gets the full width; every other page sits in a readable column.

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Mic } from "lucide-react";
import { useI18n, type Key } from "@/lib/i18n";
import { migrateLocalData, sync } from "@/lib/sync";
import { useSyncStatus } from "@/lib/useSync";
import { useActiveAvatar } from "@/lib/avatar/useAvatar";
import { getProfession } from "@/lib/avatar/professions";
import { cn } from "@/lib/utils";
import { api, useAuth } from "@/lib/auth";
import { PersonaSwitch } from "@/components/PersonaSwitch";
import { LanguagePicker } from "@/components/LanguagePicker";
import { Icon, type IconName } from "@/components/Icon";
import { AvatarSilhouette } from "@/components/avatar/AvatarStage";
import { Assistant } from "@/components/assistant/Assistant";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";

type NavItem = { href: string; label: Key; icon: IconName };

// Navigation follows the active persona. Worker: home (voice ledger), matched jobs, dues, avatar.
// Customer: their jobs (post by voice), inbox, account.
const PROVIDER_MAIN: NavItem[] = [
  { href: "/", label: "navHome", icon: "home" },
  { href: "/jobs", label: "navJobs", icon: "jobs" },
  { href: "/hisaab", label: "navDues", icon: "dues" },
  { href: "/avatar", label: "navAvatar", icon: "user" },
];
const PROVIDER_MORE: NavItem[] = [
  { href: "/kaam", label: "navWork", icon: "work" },
  { href: "/inbox", label: "navInbox", icon: "bell" },
  { href: "/profile", label: "navProfile", icon: "profile" },
  { href: "/report", label: "navReport", icon: "report" },
  { href: "/welfare", label: "navWelfare", icon: "welfare" },
  { href: "/account", label: "navAccount", icon: "user" },
  { href: "/help", label: "navHelp", icon: "help" },
  { href: "/settings", label: "navSettings", icon: "settings" },
];
const SEEKER_MAIN: NavItem[] = [
  { href: "/jobs", label: "navMyJobs", icon: "jobs" },
  { href: "/inbox", label: "navInbox", icon: "bell" },
  { href: "/account", label: "navAccount", icon: "user" },
  { href: "/help", label: "navHelp", icon: "help" },
];
const SEEKER_MORE: NavItem[] = [{ href: "/settings", label: "navSettings", icon: "settings" }];
const FOOTER: NavItem[] = [
  { href: "/help", label: "navHelp", icon: "help" },
  { href: "/settings", label: "navSettings", icon: "settings" },
];

/** Unread notifications, polled while signed in. */
function useUnread(signedIn: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!signedIn) return setN(0);
    const load = () =>
      document.visibilityState === "visible" &&
      void api<{ unread: number }>("/api/notifications?unread=true").then((r) => setN(r.unread)).catch(() => undefined);
    load();
    const id = window.setInterval(load, 30000);
    window.addEventListener("hunarbol:inbox", load);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("hunarbol:inbox", load);
    };
  }, [signedIn]);
  return n;
}

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Wordmark({ dark }: { dark?: boolean }) {
  const { t } = useI18n();
  const { state, role } = useAuth();
  return (
    <Link href={state === "signed-in" && role === "seeker" ? "/jobs" : "/"} className="group flex items-baseline gap-2" aria-label={t("appName")}>
      <span className={cn("font-display text-2xl font-extrabold tracking-tight", dark ? "text-background" : "text-foreground")}>
        Hunar<span className={dark ? "text-saffron" : "text-leaf"}>.</span>Bol
      </span>
    </Link>
  );
}


function SyncDot() {
  const { t } = useI18n();
  const { state } = useSyncStatus();
  const label = state === "offline" ? t("syncOffline") : state === "synced" ? t("syncSynced") : t("syncPending");
  return (
    <span role="status" title={label} className="label-mono flex items-center gap-1.5 text-muted-foreground">
      <span className={cn("size-2 rounded-full", state === "offline" ? "bg-signal" : state === "synced" ? "bg-leaf" : "animate-pulse bg-saffron-deep")} aria-hidden />
      <span className="hidden xl:inline">{label}</span>
      <span className="sr-only xl:hidden">{label}</span>
    </span>
  );
}

// Pages anyone can open. Everything else needs a signed-in account.
const PUBLIC_PATHS = ["/login"];

/** Routing guard: signed out → /login (remembering where they were going); signed in on /login →
 *  their home (worker: "/", customer: "/jobs"). Nothing private renders until the session is known. */
export function AppShell({ children }: { children: ReactNode }) {
  const { state, role } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const isPublic = PUBLIC_PATHS.includes(pathname);
  const home = role === "seeker" ? "/jobs" : "/";

  useEffect(() => {
    if (state === "signed-out" && !isPublic) {
      const next = pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    }
    if (state === "signed-in" && isPublic) {
      const n = new URLSearchParams(window.location.search).get("next") ?? "";
      router.replace(n.startsWith("/") && !n.startsWith("//") && n !== "/login" ? n : home);
    }
  }, [state, isPublic, pathname, home, router]);

  if (isPublic) return state === "signed-in" ? <Splash /> : <PublicShell>{children}</PublicShell>;
  if (state === "signed-in" || state === "offline-known") return <MainShell>{children}</MainShell>;
  if (state === "offline") return <OfflineScreen />;
  return <Splash />;
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center" aria-busy="true">
      <span className="orb grid size-16 animate-pulse place-items-center rounded-full">
        <Mic className="size-7" aria-hidden />
      </span>
    </div>
  );
}

function OfflineScreen() {
  const { t } = useI18n();
  const { refresh } = useAuth();
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="grid max-w-sm justify-items-center gap-4">
        <span className="orb grid size-16 place-items-center rounded-full">
          <Icon name="shield" className="size-7" />
        </span>
        <p className="font-display text-2xl font-extrabold">{t("apiOffline")}</p>
        <button type="button" onClick={() => void refresh()} className="key-3d h-12 rounded-md bg-saffron px-6 font-bold text-foreground">
          {t("retry")}
        </button>
      </div>
    </div>
  );
}

/** Before sign-in: a split screen. Left: the brand and the idea in one picture (a spoken request and
 *  its result). Right: the language and the form. No navigation, no assistant, nothing private. */
function PublicShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-dvh flex-col bg-background md:flex-row">
      {/* Brand panel */}
      <aside className="relative flex flex-col justify-between overflow-hidden bg-sidebar px-6 py-6 text-sidebar-foreground md:w-[44%] md:px-12 md:py-12">
        <span className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
          Hunar<span className="text-saffron">.</span>Bol
        </span>
        {/* The idea in one picture: someone speaks, the app understands */}
        <div className="my-6 hidden md:block" aria-hidden>
          <div className="flex items-center gap-4">
            <span className="grid size-24 shrink-0 place-items-center rounded-full bg-saffron text-foreground shadow-[0_0_0_10px_oklch(0.84_0.1_236/0.18)]">
              <Mic className="size-10" />
            </span>
            <span className="max-w-xs rounded-3xl rounded-bl-md bg-background/10 px-5 py-4 text-lg font-semibold leading-snug">“{t("heroQuote")}”</span>
          </div>
          <span className="ml-28 mt-4 inline-flex items-center gap-2 rounded-full bg-saffron px-4 py-2 text-sm font-bold text-foreground">
            <Icon name="check" className="size-4" />
            {t("heroReply")}
          </span>
        </div>
        <div>
          <h2 className="font-display text-3xl font-extrabold uppercase leading-[0.95] tracking-tight text-saffron md:text-6xl">{t("heroTitle")}</h2>
          <p className="mt-3 max-w-md text-sm text-sidebar-foreground/75 md:mt-5 md:text-lg">{t("heroBody")}</p>
        </div>
      </aside>

      {/* Form panel */}
      <div className="flex flex-1 flex-col">
        <div className="flex justify-end p-4 md:p-6">
          <LanguagePicker />
        </div>
        <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-10">
          {children}
        </main>
        <footer className="px-4 py-5 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {t("appName")}</footer>
      </div>
    </div>
  );
}

function MainShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const { avatar } = useActiveAvatar();
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const fullBleed = pathname.startsWith("/avatar");
  const { state, role, me: account } = useAuth();
  const signedIn = state === "signed-in";
  const seeker = signedIn && role === "seeker";
  const MAIN = seeker ? SEEKER_MAIN : PROVIDER_MAIN;
  const MORE = seeker ? SEEKER_MORE : PROVIDER_MORE;
  const unread = useUnread(signedIn);
  const countFor = (href: string) => (href === "/inbox" ? unread : 0);

  // Send anything saved offline and fetch the API's copy: on start, when back online, and on return to the app.
  useEffect(() => {
    migrateLocalData();
    void sync();
    const again = () => void sync();
    const onVisible = () => document.visibilityState === "visible" && again();
    window.addEventListener("online", again);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", again);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);

  const me = avatar ? (
    <span className="studio grid size-9 shrink-0 place-items-center overflow-hidden rounded-md">
      {<AvatarSilhouette a={avatar} className="h-8" />}
    </span>
  ) : (
    <span className="grid size-9 place-items-center rounded-md border border-dashed border-current opacity-60">
      <Icon name="user" className="size-4" />
    </span>
  );

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
      >
        {t("skipToContent")}
      </a>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header-first navigation: the main destinations live in the top bar; the menu button opens
            a secondary sidebar with every page, the role switch and the language. */}
        <header className="no-print sticky top-0 z-30 bg-sidebar text-sidebar-foreground shadow-[0_1px_0_0_var(--sidebar-border)]">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-3 sm:px-5 lg:gap-4">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t("openMenu")}
              className="grid size-10 shrink-0 place-items-center rounded-md text-background/80 hover:bg-sidebar-accent hover:text-background"
            >
              <Icon name="menu" />
            </button>
            <Wordmark dark />
            <nav aria-label={t("navMain")} className="ml-2 hidden h-full items-stretch md:flex">
              {MAIN.map((item) => {
                const active = isActive(pathname, item.href);
                const n = countFor(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex items-center gap-2 px-3 text-sm font-semibold transition-colors",
                      active ? "text-background" : "text-background/60 hover:text-background",
                    )}
                  >
                    <Icon name={item.icon} className="size-[18px]" />
                    <span className="hidden lg:inline">{t(item.label)}</span>
                    <span className="sr-only lg:hidden">{t(item.label)}</span>
                    {n > 0 && <span className="rounded-full bg-saffron px-1.5 text-xs font-bold text-foreground">{n}</span>}
                    {active && <span className="absolute inset-x-2 bottom-0 h-1 rounded-t bg-saffron" aria-hidden />}
                  </Link>
                );
              })}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <span className="hidden sm:block">
                <SyncDot />
              </span>
              <span className="hidden md:block">
                <PersonaSwitch dark />
              </span>
              <LanguagePicker className="hidden xl:flex" />
              {signedIn && (
                <Link
                  href="/inbox"
                  aria-label={`${t("navInbox")}${unread ? ` (${unread})` : ""}`}
                  className="relative grid size-10 place-items-center rounded-md text-background/80 hover:bg-sidebar-accent hover:text-background"
                >
                  <Icon name="bell" className="size-[18px]" />
                  {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-saffron px-1 text-[11px] font-bold text-foreground">{unread}</span>}
                </Link>
              )}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("hunarbol:talk"))}
                className="key-3d hidden h-10 items-center gap-2 rounded-md bg-saffron px-4 text-sm font-bold text-foreground md:inline-flex"
              >
                <Mic className="size-4" aria-hidden />
                {t("assistName")}
              </button>
              <Link href="/account" aria-label={t("navAccount")} className="rounded-md ring-saffron hover:ring-2">
                {me}
              </Link>
            </div>
          </div>
        </header>

        <main id="main" className={cn("flex-1", fullBleed ? "w-full pb-24 md:pb-0" : "mx-auto w-full max-w-xl px-4 pb-36 pt-6 sm:max-w-2xl sm:px-6 md:max-w-4xl md:px-8 md:pb-12 md:pt-8 lg:max-w-6xl")}>
          {children}
        </main>

        {!fullBleed && (
          <footer className="no-print border-t border-border pb-36 md:pb-0">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-5 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between md:px-8">
              <p className="flex items-center gap-2">
                <Icon name="shield" className="size-4" />
                {t(signedIn ? "footerNoteAccount" : "footerNote")}
              </p>
              <nav aria-label={t("navFooter")} className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {FOOTER.map((item) => (
                  <Link key={item.href} href={item.href} className="hover:text-foreground">
                    {t(item.label)}
                  </Link>
                ))}
                <span>© {new Date().getFullYear()} {t("appName")}</span>
              </nav>
            </div>
          </footer>
        )}

        {/* Phone bottom bar */}
        <nav
          aria-label={t("navMain")}
          className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-sidebar-border bg-sidebar px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1 text-background md:hidden"
        >
          <ul className="mx-auto grid max-w-xl grid-cols-5 items-end">
            {[MAIN[0], MAIN[1]].map((item) => (
              <TabLink key={item.href} item={item} active={isActive(pathname, item.href)} count={countFor(item.href)} />
            ))}
            <li className="flex justify-center">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("hunarbol:talk"))}
                className="orb -mt-6 grid size-16 place-items-center rounded-full"
                aria-label={t("speakNow")}
              >
                <Mic className="size-7" aria-hidden />
              </button>
            </li>
            <TabLink item={MAIN[2]} active={isActive(pathname, MAIN[2].href)} count={countFor(MAIN[2].href)} />
            <TabLink item={MAIN[3]} active={isActive(pathname, MAIN[3].href)} count={countFor(MAIN[3].href)} />
          </ul>
        </nav>
      </div>

      {/* The voice assistant lives on every screen */}
      <Assistant />

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="w-[85%] gap-0 overflow-y-auto p-0 sm:max-w-xs">
          <SheetHeader className="border-b border-border p-5">
            <SheetTitle>
              <Wordmark />
            </SheetTitle>
            <SheetDescription>{t("appTagline")}</SheetDescription>
          </SheetHeader>
          <nav aria-label={t("navMain")} className="flex flex-col p-3">
            {[...MAIN, ...MORE].map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={closeMenu}
                  aria-current={active ? "page" : undefined}
                  className={cn("flex h-12 items-center gap-3 rounded-md px-3 text-base font-medium", active ? "bg-foreground text-background" : "hover:bg-muted")}
                >
                  <Icon name={item.icon} />
                  {t(item.label)}
                </Link>
              );
            })}
          </nav>
          <div className="mt-auto grid gap-3 border-t border-border p-5">
            {signedIn ? (
              <PersonaSwitch large />
            ) : (
              <Link href="/login" onClick={closeMenu} className="key-3d flex h-12 items-center justify-center rounded-md bg-saffron font-bold text-foreground">
                {t("signIn")}
              </Link>
            )}
            <p className="label-mono text-muted-foreground">{t("langLabel")}</p>
            <LanguagePicker className="w-full" />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function TabLink({ item, active, count = 0 }: { item: NavItem; active: boolean; count?: number }) {
  const { t } = useI18n();
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn("flex flex-col items-center gap-1 py-1.5 text-[11px] font-medium", active ? "text-saffron" : "text-background/60")}
      >
        <span className="relative">
          <Icon name={item.icon} />
          {count > 0 && <span className="absolute -right-2 -top-1 size-2.5 rounded-full bg-saffron" aria-label={String(count)} />}
        </span>
        <span className="max-w-full truncate">{t(item.label)}</span>
      </Link>
    </li>
  );
}
