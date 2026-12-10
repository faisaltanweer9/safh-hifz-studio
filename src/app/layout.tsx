import type { Metadata } from "next";
import localFont from "next/font/local";
import { GeistSans } from "geist/font/sans";
import {
  Instrument_Serif,
  Noto_Naskh_Arabic,
  Plus_Jakarta_Sans,
  Space_Mono,
} from "next/font/google";

import { starterConfig } from "../../starter.config";
import StarterShell from "@/components/starter-shell";
import "./globals.css";

const instrumentSerifFont = Instrument_Serif({
  subsets: ["latin"],
  variable: "--font-instrument-serif",
  weight: ["400"],
});

const fallbackSansFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700"],
});

const arabicFont = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  variable: "--font-noto-arabic",
  weight: ["400", "500", "600", "700"],
});

const uthmanicHafsFont = localFont({
  src: "./fonts/UthmanicHafs1Ver18.woff2",
  variable: "--font-uthmanic-hafs",
  display: "swap",
});

const indopakFont = localFont({
  src: "./fonts/indopak-nastaleeq-waqf-lazim-v4.2.1.woff2",
  variable: "--font-indopak",
  display: "swap",
});

const monoFont = Space_Mono({
  subsets: ["latin"],
  variable: "--font-space-mono",
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  description: starterConfig.app.description,
  icons: {
    apple: "/safh-logo.png",
    icon: "/safh-logo.png",
  },
  metadataBase: new URL(process.env.APP_BASE_URL || "http://localhost:3000"),
  openGraph: {
    description: starterConfig.app.description,
    images: [{ url: "/safh-logo.png", width: 512, height: 512, alt: "Safh Hifz Studio" }],
    title: starterConfig.app.name,
  },
  title: starterConfig.app.name,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("safh_theme_v1");if(t==="light"||t==="dark"){document.documentElement.setAttribute("data-theme",t);}else if(t==="midnight"||t==="dark-obsidian"){document.documentElement.setAttribute("data-theme","dark");localStorage.setItem("safh_theme_v1","dark");}else if(t==="parchment"||t==="daylight"){document.documentElement.setAttribute("data-theme","light");localStorage.setItem("safh_theme_v1","light");}}catch(e){}`,
          }}
        />
      </head>
      <body
        className={`${GeistSans.variable} ${instrumentSerifFont.variable} ${fallbackSansFont.variable} ${arabicFont.variable} ${uthmanicHafsFont.variable} ${indopakFont.variable} ${monoFont.variable}`}
      >
        <StarterShell />
        {children}
      </body>
    </html>
  );
}
