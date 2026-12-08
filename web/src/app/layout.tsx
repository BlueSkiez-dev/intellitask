import type { Metadata } from "next";
import { Literata, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme";

const literata = Literata({
  subsets: ["latin"],
  variable: "--font-literata",
  axes: ["opsz"],
  style: ["normal", "italic"],
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Intellitask",
  description: "Turn information into coordinated execution.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // suppressHydrationWarning: the theme script sets data-theme on <html> before React loads.
    <html lang="en" className={`${literata.variable} ${instrumentSans.variable}`} suppressHydrationWarning>
      <body>
        {/* Runs before the page paints, so a chosen theme never flashes the wrong colours. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} suppressHydrationWarning />
        {children}
      </body>
    </html>
  );
}
