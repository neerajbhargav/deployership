import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, IBM_Plex_Mono, Zen_Kaku_Gothic_New } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import AccountLink from "@/app/auth/AccountLink";
import Chrome from "./chrome";
import { SITE } from "./site";
import "./globals.css";

const serif = Bodoni_Moda({ subsets: ["latin"], axes: ["opsz"], variable: "--font-serif" });
// No preload: Google labels only the last slices of this Japanese family, so next/font takes 239 of its files for Latin.
// Preloading them all held back the first text on every page.
const sans = Zen_Kaku_Gothic_New({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-sans", preload: false });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-mono" });

const description = "Cards for what you build, from the ideas you never shipped to the apps people install. Every finish and every number is earned from public evidence.";

// The share image is app/opengraph-image.tsx. Pages with their own image (a card, a shared Mac or Unshipped card) replace it.
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: "Deployership",
  description,
  openGraph: { title: "Deployership", description, siteName: "Deployership", type: "website" },
  twitter: { card: "summary_large_image" }, // X reads the title and description from each page's og: tags
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8e8e5" },
    { media: "(prefers-color-scheme: dark)", color: "#141517" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <Chrome account={<AccountLink />}>{children}</Chrome>
        {/* Cookieless page views only (DECISIONS.md #14). It sends nothing outside a Vercel deployment. */}
        <Analytics />
      </body>
    </html>
  );
}
