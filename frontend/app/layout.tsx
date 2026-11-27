import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "Hunar Bol: apna kaam bolo, hisaab rakho",
  description: "Speak your work profile and workdays. Keep a wage record in your own language.",
};

export const viewport: Viewport = {
  themeColor: "#ff7a1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body className="antialiased">
        <I18nProvider>
          <AppShell>{children}</AppShell>
        </I18nProvider>
      </body>
    </html>
  );
}
