import type { Metadata, Viewport } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";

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
          <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-10 pt-8">{children}</main>
        </I18nProvider>
      </body>
    </html>
  );
}
