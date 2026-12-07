import type { Metadata } from "next";
import { LanguageProvider } from "@/src/components/language-provider";
import { ThemeProvider } from "@/src/components/theme-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Digital Hub — Your tools, all in one place",
    template: "%s — Digital Hub",
  },
  description:
    "A connected workspace for cloud media tools, native software, and points-based services.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
