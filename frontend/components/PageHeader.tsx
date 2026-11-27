import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icon";

export function PageHeader({
  title,
  sub,
  back,
  actions,
}: {
  title: string;
  sub?: string;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 md:mb-8">
      {back && (
        <Link href={back.href} className="no-print mb-3 inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <Icon name="back" className="h-4 w-4" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          {sub && <p className="mt-1 text-sm text-muted-foreground md:text-base">{sub}</p>}
        </div>
        {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}
