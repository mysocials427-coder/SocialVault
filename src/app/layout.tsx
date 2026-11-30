import type { Metadata, Viewport } from "next";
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
    default: "SocialVault",
    template: "%s | SocialVault",
  },
  description:
    "Top up your wallet via MTN or Orange Money, choose your platform and account age, and get instant login credentials delivered directly to your vault.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "SocialVault",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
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

export const viewport: Viewport = {
  themeColor: "#020617",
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