import Link from 'next/link';
import { ShieldCheck, Zap, Lock, ArrowRight } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Header */}
      <header className="border-b border-slate-800/80 px-6 py-4 flex items-center justify-between max-w-6xl mx-auto w-full">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
          <ShieldCheck className="w-6 h-6 text-emerald-400" />
          <span>SocialVault</span>
        </div>
        <div className="flex items-center gap-4">
          <Link
            href="/login"
            className="text-sm font-medium text-slate-300 hover:text-white transition"
          >
            Sign In
          </Link>
          <Link
            href="/login?mode=signup"
            className="text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-lg transition"
          >
            Create Account
          </Link>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 text-center max-w-4xl mx-auto py-20">
        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 mb-6">
          Instant Delivery • MTN & Orange Money Supported
        </span>

        <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white mb-6 leading-tight">
          Verified Aged Social Media Accounts, Delivered Instantly.
        </h1>

        <p className="text-lg text-slate-400 max-w-2xl mb-10">
          Top up your wallet in XAF, choose your platform and account age, and
          receive exclusive login credentials immediately in your personal vault.
        </p>

        <div className="flex flex-col sm:flex-row gap-4">
          <Link
            href="/login?mode=signup"
            className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-8 py-3.5 rounded-xl transition text-base"
          >
            Get Started <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-medium px-8 py-3.5 rounded-xl transition text-base"
          >
            Client / Admin Login
          </Link>
        </div>

        {/* Feature Highlights */}
        <div className="grid sm:grid-cols-3 gap-6 mt-20 text-left w-full">
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
            <Zap className="w-6 h-6 text-emerald-400 mb-3" />
            <h3 className="font-semibold text-white mb-1">Instant Pop-up & Library</h3>
            <p className="text-sm text-slate-400">
              Credentials appear on-screen the second your order completes and stay saved in your library.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
            <Lock className="w-6 h-6 text-emerald-400 mb-3" />
            <h3 className="font-semibold text-white mb-1">100% Exclusive Ownership</h3>
            <p className="text-sm text-slate-400">
              Every purchased login is permanently removed from public stock so it is never resold.
            </p>
          </div>
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800">
            <ShieldCheck className="w-6 h-6 text-emerald-400 mb-3" />
            <h3 className="font-semibold text-white mb-1">Local Fapshi Top-Ups</h3>
            <p className="text-sm text-slate-400">
              Fund your account seamlessly using MTN Mobile Money or Orange Money in XAF.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}