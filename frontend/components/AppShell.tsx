"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n, type Key } from "@/lib/i18n";
import { loadProfile } from "@/lib/profile";
import { migrateLocalData, sync } from "@/lib/sync";
import { useDataVersion, useSyncStatus } from "@/lib/useSync";
import { cn } from "@/lib/utils";
import { LanguagePicker } from "@/components/LanguagePicker";
import { Icon, type IconName } from "@/components/Icon";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type NavItem = { href: string; label: Key; icon: IconName };

const MAIN: NavItem[] = [
  { href: "/", label: "navHome", icon: "home" },
  { href: "/kaam", label: "navWork", icon: "work" },
  { href: "/hisaab", label: "navDues", icon: "dues" },
  { href: "/profile", label: "navProfile", icon: "profile" },
];

const MORE: NavItem[] = [
  { href: "/report", label: "navReport", icon: "report" },
  { href: "/welfare", label: "navWelfare", icon: "welfare" },
  { href: "/help", label: "navHelp", icon: "help" },
  { href: "/settings", label: "navSettings", icon: "settings" },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "tile-3d grid size-10 shrink-0 place-items-center rounded-xl text-lg font-bold",
        className,
      )}
      aria-hidden
    >
      ह
    </span>
  );
}

function Brand({ compact }: { compact?: boolean }) {
  const { t } = useI18n();
  return (
    <Link href="/" className="flex min-w-0 items-center gap-3" aria-label={t("appName")}>
      <Logo />
      {!compact && (
        <span className="min-w-0">
          <span className="block text-base font-bold leading-tight tracking-tight">{t("appName")}</span>
          <span className="block truncate text-xs text-muted-foreground">{t("appTagline")}</span>
        </span>
      )}
    </Link>
  );
}

/** Sidebar link: icon only with a tooltip on tablets, icon and label on laptops. */
function RailLink({ item, active }: { item: NavItem; active: boolean }) {
  const { t } = useI18n();
  const link = (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 items-center justify-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors lg:justify-start",
        active ? "surface-3d-dark bg-foreground text-background" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      <Icon name={item.icon} />
      <span className="sr-only lg:not-sr-only">{t(item.label)}</span>
    </Link>
  );
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="lg:hidden">
        {t(item.label)}
      </TooltipContent>
    </Tooltip>
  );
}

function SyncPill({ state }: { state: string }) {
  const { t } = useI18n();
  const label = state === "offline" ? t("syncOffline") : state === "synced" ? t("syncSynced") : t("syncPending");
  const dot = state === "offline" ? "bg-amber-500" : state === "synced" ? "bg-leaf" : "bg-sky-500 animate-pulse";
  return (
    <span role="status" title={label} className="flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground ring-1 ring-border">
      <span className={cn("size-2 rounded-full", dot)} aria-hidden />
      <span className="hidden lg:inline">{label}</span>
      <span className="sr-only lg:hidden">{label}</span>
    </span>
  );
}

function TabLink({ item, active }: { item: NavItem; active: boolean }) {
  const { t } = useI18n();
  return (
    <li>
      <Link
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={cn("flex flex-col items-center gap-1 py-1.5 text-[11px] font-medium transition-colors", active ? "text-primary" : "text-muted-foreground")}
      >
        <span className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors", active && "bg-secondary")}>
          <Icon name={item.icon} />
        </span>
        <span className="max-w-full truncate">{t(item.label)}</span>
      </Link>
    </li>
  );
}

function SheetLink({ item, active }: { item: NavItem; active: boolean }) {
  const { t } = useI18n();
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-12 items-center gap-3 rounded-xl px-4 text-base font-medium transition-colors",
        active ? "bg-foreground text-background" : "hover:bg-accent",
      )}
    >
      <Icon name={item.icon} />
      {t(item.label)}
    </Link>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [name, setName] = useState("");

  const { state: syncState } = useSyncStatus();
  const version = useDataVersion();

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

  // Close the phone menu after navigating, and refresh the greeting (the profile may have changed).
  useEffect(() => {
    setMenuOpen(false);
    setName(loadProfile().name.trim());
  }, [pathname, version]);

  const first = name.split(/\s+/)[0] ?? "";
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const year = new Date().getFullYear();

  return (
    <TooltipProvider delayDuration={200}>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-xl focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
        >
          {t("skipToContent")}
        </a>

        {/* Sidebar: icon rail on tablets, full sidebar on laptops and wider */}
        <aside className="no-print hidden w-[76px] shrink-0 flex-col gap-6 border-r bg-sidebar/80 px-3 py-5 backdrop-blur-xl md:sticky md:top-0 md:flex md:h-dvh lg:w-64 lg:px-4">
          <div className="flex justify-center lg:justify-start lg:px-1">
            <span className="lg:hidden">
              <Brand compact />
            </span>
            <span className="hidden lg:block">
              <Brand />
            </span>
          </div>
          <nav aria-label={t("navMain")} className="flex flex-col gap-1">
            {MAIN.map((item) => (
              <RailLink key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}
          </nav>
          <Separator />
          <nav aria-label={t("navMore")} className="flex flex-col gap-1">
            <p className="hidden px-3 pb-1 text-xs font-medium text-muted-foreground lg:block">{t("navMore")}</p>
            {MORE.map((item) => (
              <RailLink key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}
          </nav>
          <Link
            href="/"
            className="surface-3d-dark mt-auto hidden items-center gap-3 rounded-2xl bg-gradient-to-br from-[oklch(0.28_0.03_55)] to-foreground p-3.5 text-background transition hover:-translate-y-0.5 lg:flex"
          >
            <span className="orb grid size-11 place-items-center rounded-full">
              <Icon name="mic" />
            </span>
            <span className="text-sm">
              <span className="block font-semibold">{t("sideSpeakTitle")}</span>
              <span className="block text-background/60">{t("sideSpeakSub")}</span>
            </span>
          </Link>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header on every screen size */}
          <header className="no-print sticky top-0 z-30 border-b bg-background/80 backdrop-blur-xl">
            <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 md:px-8">
              <div className="min-w-0 flex-1 md:hidden">
                <Brand />
              </div>
              <p className="hidden text-sm text-muted-foreground md:block">
                {first ? t("helloName", { name: first }) : t("helloGuest")}
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <SyncPill state={syncState} />
                <LanguagePicker className="hidden sm:flex" />
                <Button asChild className="hidden h-10 rounded-full px-4 md:inline-flex">
                  <Link href="/">
                    <Icon name="mic" className="size-4" />
                    {t("speakNow")}
                  </Link>
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="size-10 rounded-full" aria-label={t("navProfile")}>
                      <Avatar className="size-9">
                        <AvatarFallback className="bg-secondary font-semibold text-secondary-foreground">
                          {initials || <Icon name="user" className="size-4" />}
                        </AvatarFallback>
                      </Avatar>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="truncate">{name || t("helloGuest")}</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {[MAIN[3], ...MORE].map((item) => (
                      <DropdownMenuItem key={item.href} asChild className="h-10 cursor-pointer">
                        <Link href={item.href}>
                          <Icon name={item.icon} className="size-4" />
                          {t(item.label)}
                        </Link>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setMenuOpen(true)}
                  aria-label={t("openMenu")}
                  className="size-10 rounded-full md:hidden"
                >
                  <Icon name="menu" />
                </Button>
              </div>
            </div>
          </header>

          <main id="main" className="mx-auto w-full max-w-xl flex-1 px-4 pb-10 pt-6 sm:max-w-2xl sm:px-6 md:max-w-4xl md:px-8 md:pt-8 lg:max-w-6xl">
            {children}
          </main>

          <footer className="no-print mt-auto border-t bg-background/60 pb-28 md:pb-0">
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-6 text-sm text-muted-foreground sm:px-6 md:flex-row md:items-center md:justify-between md:px-8">
              <p className="flex items-center gap-2">
                <Icon name="shield" className="size-4" />
                {t("footerNote")}
              </p>
              <nav aria-label={t("navFooter")} className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {MORE.map((item) => (
                  <Link key={item.href} href={item.href} className="hover:text-foreground">
                    {t(item.label)}
                  </Link>
                ))}
                <Link href="/welcome" className="hover:text-foreground">
                  {t("navWelcome")}
                </Link>
                <span>© {year} {t("appName")}</span>
              </nav>
            </div>
          </footer>

          {/* Bottom tab bar: phones only */}
          <nav
            aria-label={t("navMain")}
            className="no-print fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl md:hidden"
          >
            <ul className="mx-auto grid max-w-xl grid-cols-5 items-end">
              {[MAIN[0], MAIN[1]].map((item) => (
                <TabLink key={item.href} item={item} active={isActive(pathname, item.href)} />
              ))}
              <li className="flex justify-center">
                {/* Raised centre button: the app's main action is always one tap away */}
                <Link
                  href="/"
                  aria-label={t("navSpeak")}
                  className="-mt-7 flex flex-col items-center gap-1 text-[11px] font-semibold text-primary"
                >
                  <span className="orb grid size-16 place-items-center rounded-full text-white ring-4 ring-background">
                    <Icon name="mic" className="size-7 drop-shadow-[0_2px_3px_rgba(80,20,0,0.45)]" />
                  </span>
                  {t("navSpeak")}
                </Link>
              </li>
              <TabLink item={MAIN[2]} active={isActive(pathname, MAIN[2].href)} />
              <li>
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  className={cn(
                    "flex w-full flex-col items-center gap-1 py-1.5 text-[11px] font-medium",
                    [MAIN[3], ...MORE].some((m) => isActive(pathname, m.href)) ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <span className="grid h-8 w-14 place-items-center rounded-full">
                    <Icon name="more" />
                  </span>
                  <span>{t("navMore")}</span>
                </button>
              </li>
            </ul>
          </nav>
        </div>

        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetContent side="right" className="w-[85%] gap-0 p-0 sm:max-w-xs">
            <SheetHeader className="border-b p-5">
              <SheetTitle className="flex items-center gap-3">
                <Logo />
                {t("appName")}
              </SheetTitle>
              <SheetDescription>{t("appTagline")}</SheetDescription>
            </SheetHeader>
            <nav aria-label={t("navMain")} className="flex flex-col gap-1 overflow-y-auto p-3">
              {MAIN.map((item) => (
                <SheetLink key={item.href} item={item} active={isActive(pathname, item.href)} />
              ))}
              <Separator className="my-2" />
              {MORE.map((item) => (
                <SheetLink key={item.href} item={item} active={isActive(pathname, item.href)} />
              ))}
              <SheetLink item={{ href: "/welcome", label: "navWelcome", icon: "spark" }} active={pathname === "/welcome"} />
            </nav>
            <div className="mt-auto border-t p-5">
              <p className="mb-2 text-sm font-medium text-muted-foreground">{t("langLabel")}</p>
              <LanguagePicker className="w-full" />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </TooltipProvider>
  );
}
