import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "SocialVault — Secured Social Media Accounts",
    template: "%s | SocialVault",
  },
  description:
    "Top up your wallet via MTN or Orange Money, choose your platform and account age, and get instant login credentials delivered directly to your vault.",
  openGraph: {
    title: "SocialVault — Secured Social Media Accounts",
    description:
      "Top up your wallet via MTN or Orange Money, choose your platform and account age, and get instant login credentials delivered directly to your vault.",
    siteName: "SocialVault",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "SocialVault — Secured Social Media Accounts",
    description:
      "Top up your wallet via MTN or Orange Money, choose your platform and account age, and get instant login credentials delivered directly to your vault.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased dark`}
    >
      <body className="min-h-full flex flex-col bg-slate-950 text-slate-100">
        {children}
      </body>
    </html>
  );
}