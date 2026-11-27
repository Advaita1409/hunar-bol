import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AppShell } from "@/components/AppShell";
import { PrefsProvider } from "@/lib/prefs";
import { Toaster } from "@/components/ui/sonner";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Hunar Bol: apna kaam bolo, hisaab rakho",
  description: "Speak your work profile and workdays. Keep a wage record in your own language.",
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  themeColor: "#ff7a1a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // translate="no": the Hindi screens are Hinglish in Latin script, which Chrome mistakes for text to translate.
    <html lang="hi" translate="no" className={cn("font-sans", geist.variable)}>
      <body className="antialiased">
        <I18nProvider>
          <PrefsProvider>
            <AppShell>{children}</AppShell>
            <Toaster position="top-center" richColors />
          </PrefsProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
