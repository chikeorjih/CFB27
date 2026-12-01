import type { Metadata } from "next";
import { Big_Shoulders, Open_Sans, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import { IS_DEMO } from "@/lib/demo";

// Stand-in for "Field Gothic No85" (a commercial typeface, not available on
// Google Fonts / not present in this project) - Big Shoulders is the closest
// free match to its condensed industrial-gothic character. Swap for the
// real Field Gothic font files if/when they're added to the project.
const headlineFont = Big_Shoulders({
  variable: "--font-headline",
  subsets: ["latin"],
  weight: "800",
  style: ["normal"],
});

const openSans = Open_Sans({
  variable: "--font-body",
  subsets: ["latin"],
});

const barlow = Barlow_Condensed({
  variable: "--font-stat",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "The Weekly Snap",
  description: "Your dynasty, covered like a real beat.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${headlineFont.variable} ${openSans.variable} ${barlow.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {IS_DEMO && (
          <div className="border-b border-border bg-surface px-6 py-1.5 text-center font-stat text-[11px] text-muted">
            Demo: a read-only snapshot of one dynasty. Personas are fictional. Unofficial fan project, not affiliated with EA Sports or ESPN.
          </div>
        )}
        {children}
      </body>
    </html>
  );
}
