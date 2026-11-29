import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AppShell } from "@/components/AppShell";
import { PrefsProvider } from "@/lib/prefs";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "@/components/ui/sonner";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });
// Display face: a characterful grotesque with optical sizes, used for headings and big numbers.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", weight: ["500", "700", "800"] });

export const metadata: Metadata = {
  title: "Hunar Bol: apna kaam bolo, hisaab rakho",
  description: "Speak your work profile and workdays. Keep a wage record in your own language.",
  other: { google: "notranslate" },
};

export const viewport: Viewport = {
  themeColor: "#1b1d17",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // translate="no": the Hindi screens are Hinglish in Latin script, which Chrome mistakes for text to translate.
    <html lang="hi" translate="no" className={cn("font-sans", geist.variable, geistMono.variable, bricolage.variable)}>
      <body className="antialiased">
        <I18nProvider>
          <PrefsProvider>
            <AuthProvider>
              <AppShell>{children}</AppShell>
              <Toaster position="top-center" richColors />
            </AuthProvider>
          </PrefsProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
