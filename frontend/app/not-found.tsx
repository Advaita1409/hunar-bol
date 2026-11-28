"use client";

import { ButtonLink } from "@/components/kit";
import { useI18n } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center py-16 text-center">
      <p className="font-display text-8xl font-extrabold text-foreground">404</p>
      <h1 className="mt-4 text-2xl font-bold">{t("notFoundTitle")}</h1>
      <p className="mt-2 max-w-sm text-muted-foreground">{t("notFoundBody")}</p>
      <ButtonLink href="/" variant="primary" icon="home" className="mt-8">
        {t("navHome")}
      </ButtonLink>
    </div>
  );
}
