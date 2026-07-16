import type { Metadata } from "next";
import { Graduate, Open_Sans, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const graduate = Graduate({
  variable: "--font-headline",
  subsets: ["latin"],
  weight: "400",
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
      className={`${graduate.variable} ${openSans.variable} ${barlow.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
