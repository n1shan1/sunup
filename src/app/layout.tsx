import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next } from "next/font/google";
import { DESCRIPTION, NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Made so that similar characters can't be mistaken for each other, which is what a page of numbers needs.
const font = Atkinson_Hyperlegible_Next({ variable: "--font-atkinson", subsets: ["latin"], adjustFontFallback: false, fallback: ["system-ui", "sans-serif"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${NAME}: what needs the owner today`, template: `%s | ${NAME}` },
  description: DESCRIPTION,
  openGraph: { siteName: NAME, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f3f5f9" }, { media: "(prefers-color-scheme: dark)", color: "#10141d" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-US" className={font.variable}><body>{children}</body></html>;
}
