import Link from 'next/link';
import {
  ShieldCheck,
  ArrowRight,
  Zap,
  Wallet,
  Lock,
  Layers,
  Clock,
  KeyRound,
  FileCheck2,
  Database,
  RefreshCw,
  HelpCircle,
} from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden flex flex-col">
      {/* Top Navbar */}
      <header className="border-b border-slate-800/80 bg-slate-950/85 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 font-bold text-base sm:text-lg text-white min-w-0"
          >
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 shrink-0" />
            <span className="truncate">SocialVault</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-medium text-slate-300 hover:text-white px-2.5 sm:px-3 py-2 rounded-xl transition"
            >
              Sign In
            </Link>
            <Link
              href="/login"
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm px-3.5 sm:px-4 py-2 rounded-xl transition whitespace-nowrap"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24 text-center">
          <div className="inline-flex items-center justify-center gap-2 mx-auto px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium mb-6 max-w-full">
            <span className="truncate">Instant Delivery • MTN &amp; Orange Money Supported</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-black tracking-tight text-white leading-[1.06] max-w-4xl mx-auto">
            Verified Social Media Accounts, Delivered Instantly.
          </h1>

          <p className="mt-5 sm:mt-6 text-sm sm:text-lg text-slate-400 max-w-2xl mx-auto leading-relaxed">
            Top up your wallet ,choose your platform and account age, and receive
            exclusive login credentials immediately in your personal vault.
          </p>

          <div className="mt-8 sm:mt-10 flex items-center justify-center">
            <Link
              href="/login"
              className="inline-flex items-center justify-center gap-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm sm:text-base px-7 sm:px-8 py-3.5 sm:py-4 rounded-2xl transition cursor-pointer shadow-lg shadow-emerald-500/15"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            </Link>
          </div>

          {/* Core Pillars */}
          <div className="mt-14 sm:mt-20 grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
                <Wallet className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-white">Wallet &amp; Fapshi Checkout</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Fund your wallet balance cleanly and complete instant checkout without manual back-and-forth.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
                <Zap className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-white">Instant Credential Vault</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Credentials appear immediately after purchase and remain organized inside My Library.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-3">
                <Lock className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold text-white">Sold Strictly Once</h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Every login is claimed atomically by one buyer and removed from public availability forever.
              </p>
            </div>
          </div>
        </section>

        {/* How SocialVault Works */}
        <section className="border-t border-slate-800/80 bg-slate-900/30 py-14 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Workflow
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white mt-1.5">
                How SocialVault Works From Top-Up to Delivery
              </h2>
              <p className="text-xs sm:text-base text-slate-400 mt-2 leading-relaxed">
                Designed for speed, clarity, and strict inventory accuracy so buyers only see real stock and receive immediate access.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-400">STEP 01</div>
                <h3 className="text-base font-bold text-white">Create or Access Your Account</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Click Get Started to sign in or register. Your personal client profile tracks your wallet balance, purchase history, and owned credentials.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-400">STEP 02</div>
                <h3 className="text-base font-bold text-white">Top Up Your Wallet</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Initiate a deposit through Fapshi and verify payment status. Approved funds credit your wallet balance so you are ready to check out.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-400">STEP 03</div>
                <h3 className="text-base font-bold text-white">Pick Platform &amp; Age Tier</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Browse active social media platforms and select the account age tier that matches your campaign, testing, or growth workflow.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-2.5">
                <div className="text-xs font-extrabold text-emerald-400">STEP 04</div>
                <h3 className="text-base font-bold text-white">Claim Unique Credentials</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  When stock is available and your balance covers the price, one unique login is locked to your account and displayed right away.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Single-Sale Guarantee & Security Architecture */}
        <section className="border-t border-slate-800/80 py-14 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Security &amp; Exclusivity
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white leading-tight">
                How Logins Are Secured and Sold Strictly Once
              </h2>
              <p className="text-xs sm:text-base text-slate-400 leading-relaxed">
                Re-selling the same credentials or letting two buyers race for the last account creates risk. SocialVault enforces exclusivity and access control at the database and application layers.
              </p>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-2">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <Database className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Atomic Stock Locking</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Purchases claim a single available inventory item inside a transactional check so concurrent buyers cannot receive the same login.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-2">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Sold Status &amp; Buyer Binding</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Once purchased, the account transitions from available to sold and binds to the buyer&apos;s ID, removing it from public stock counts.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-2">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <FileCheck2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Zero-Stock Purchase Protection</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Whenever a tier has 0 in stock, the purchase action stays locked so no order can proceed without real inventory—even when wallet funds are available.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/80 border border-slate-800 p-5 space-y-2">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  <RefreshCw className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Role &amp; Session Guardrails</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Row-level security and role checks separate client vaults from administrative catalog and user controls, protecting account data at rest and in transit.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Catalog & Delivery Standards */}
        <section className="border-t border-slate-800/80 bg-slate-900/30 py-14 sm:py-20">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
                Catalog &amp; Standards
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white mt-1.5">
                Structured Platforms, Age Tiers &amp; Vault Hygiene
              </h2>
              <p className="text-xs sm:text-base text-slate-400 mt-2 leading-relaxed">
                Every listing is organized by platform and age tier with transparent pricing and one-click credential copying inside your library.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3">
                <Layers className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Multi-Platform Organization</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Platforms are managed dynamically so active networks display clearly while inactive or retired categories are kept out of buyer checkout.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3">
                <Clock className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Clear Age &amp; Price Tiers</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Each age tier displays its label, tier notes, price, and live available count so you can compare options before confirming an order.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-3">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">Post-Delivery Best Practices</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Copy your credentials into your personal vault right after purchase, update passwords and security recovery settings promptly, and avoid sharing login details.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Frequently Asked Questions */}
        <section className="border-t border-slate-800/80 py-14 sm:py-20">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-400">
                <HelpCircle className="w-4 h-4" />
                <span>FAQ</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-white">
                Common Questions About SocialVault
              </h2>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-1.5">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Is any account ever sold to more than one buyer?
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  No. Each account in inventory is marked sold upon purchase and tied to a single buyer, preventing duplicate delivery.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-1.5">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  What happens if a tier shows 0 in stock even when my wallet has funds?
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Purchase remains locked whenever available inventory is zero. You can check another age tier or platform, or return once new stock is uploaded.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-1.5">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Where can I view my purchased logins again later?
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  In addition to appearing immediately in the delivery pop-up after checkout, every purchased account is stored in your dashboard&apos;s My Library tab.
                </p>
              </div>

              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-1.5">
                <h3 className="text-sm sm:text-base font-bold text-white">
                  How do I sign in or create an account?
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Select Get Started above to go to the login page, where you can sign into an existing account or create a new one.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-8 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>SocialVault</span>
          </div>
          <p className="text-center sm:text-left">
            Single-sale account delivery • Wallet &amp; Fapshi support • Instant vault access.
          </p>
          <Link
            href="/login"
            className="text-emerald-400 hover:text-emerald-300 font-semibold transition"
          >
            Go to Login →
          </Link>
        </div>
      </footer>
    </div>
  );
}