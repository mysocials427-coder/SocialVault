'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  Wallet,
  ArrowLeft,
  Loader2,
  X,
  AlertTriangle,
} from 'lucide-react';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  wallet_balance: number;
}

interface Platform {
  id: string;
  name: string;
  description?: string | null;
  has_directories?: boolean | null;
  direct_price_xaf?: number | null;
}

interface PlatformDirectory {
  id: string;
  platform_id: string;
  name: string;
  description?: string | null;
  price_xaf?: number | null;
}

interface AgeTier {
  id: string;
  platform_id: string;
  directory_id?: string | null;
  label: string;
  price_xaf: number;
  description?: string | null;
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [supabase] = useState(() => createClient());

  const platformId = searchParams.get('platformId') || '';
  const directoryId = searchParams.get('directoryId') || '';
  const tierId = searchParams.get('tierId') || '';
  const priceParam = searchParams.get('priceXaf') || '';

  const [loading, setLoading] = useState(true);
  const [proceeding, setProceeding] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [directory, setDirectory] = useState<PlatformDirectory | null>(null);
  const [tier, setTier] = useState<AgeTier | null>(null);
  const [availableStock, setAvailableStock] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCheckoutData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace('/login');
      return;
    }

    const [{ data: profileData }, { data: platData }, { data: rpcCount }, { data: directInv }] =
      await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        platformId
          ? supabase.from('platforms').select('*').eq('id', platformId).maybeSingle()
          : Promise.resolve({ data: null }),
        platformId
          ? supabase.rpc('get_available_stock_count', {
              p_platform_id: platformId,
              p_directory_id: directoryId || null,
              p_tier_id: tierId || null,
            })
          : Promise.resolve({ data: 0 }),
        platformId
          ? supabase
              .from('account_inventory')
              .select('id, directory_id, age_tier_id, status')
              .eq('platform_id', platformId)
          : Promise.resolve({ data: [] }),
      ]);

    if (profileData) {
      setProfile({
        ...profileData,
        wallet_balance: Number(profileData.wallet_balance || 0),
      });
    }

    setPlatform((platData as Platform | null) || null);

    if (directoryId) {
      const { data: dirData } = await supabase
        .from('platform_directories')
        .select('*')
        .eq('id', directoryId)
        .maybeSingle();
      setDirectory((dirData as PlatformDirectory | null) || null);
    } else {
      setDirectory(null);
    }

    if (tierId) {
      const { data: tierData } = await supabase
        .from('age_tiers')
        .select('*')
        .eq('id', tierId)
        .maybeSingle();
      setTier((tierData as AgeTier | null) || null);
    } else {
      setTier(null);
    }

    // Use RPC count when > 0, and also check direct table rows if visible via RLS
    const availRows = ((directInv || []) as {
      id: string;
      directory_id?: string | null;
      age_tier_id?: string | null;
      status?: string | null;
    }[]).filter((r) => (r.status || '').toLowerCase() === 'available');

    let directCount = availRows.length;
    if (tierId) {
      const exactTier = availRows.filter((r) => r.age_tier_id === tierId);
      if (exactTier.length > 0) directCount = exactTier.length;
    } else if (directoryId) {
      const exactDir = availRows.filter((r) => r.directory_id === directoryId);
      if (exactDir.length > 0) directCount = exactDir.length;
    }

    const numericRpc = typeof rpcCount === 'number' ? rpcCount : Number(rpcCount || 0);
    setAvailableStock(Math.max(numericRpc, directCount));
    setLoading(false);
  }, [supabase, router, platformId, directoryId, tierId]);

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  const totalPrice = (() => {
    if (tier && Number(tier.price_xaf) > 0) return Number(tier.price_xaf);
    if (directory && Number(directory.price_xaf) > 0) return Number(directory.price_xaf);
    if (platform && Number(platform.direct_price_xaf) > 0) return Number(platform.direct_price_xaf);
    const parsedParam = Number(priceParam);
    if (Number.isFinite(parsedParam) && parsedParam > 0) return parsedParam;
    return 0;
  })();

  const walletBalance = Number(profile?.wallet_balance ?? 0);
  const hasEnoughBalance = walletBalance >= totalPrice;
  const hasStock = availableStock > 0;

  const handleProceedWithPurchase = async () => {
    setErrorMsg(null);

    if (!hasEnoughBalance) {
      setErrorMsg('insufficient balance to continue purchace');
      return;
    }

    if (!hasStock) {
      setErrorMsg('No logins are currently available in stock for this selection.');
      return;
    }

    setProceeding(true);
    try {
      const res = await fetch('/api/purchase/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platformId,
          directoryId: directoryId || null,
          tierId: tierId || null,
          amountXaf: totalPrice,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data?.paymentUrl) {
        setErrorMsg(data?.error || 'Could not redirect to Fapshi payment.');
        setProceeding(false);
        return;
      }

      window.location.href = data.paymentUrl;
    } catch {
      setErrorMsg('Network error while connecting to Fapshi.');
      setProceeding(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
        <span className="text-sm">Checking wallet &amp; stock...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 px-3 sm:px-6 py-6 sm:py-10 overflow-x-hidden">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.push('/dashboard')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 cursor-pointer active:scale-[0.98]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </button>

          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl text-xs">
            <Wallet className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-400">Wallet:</span>
            <span className="font-extrabold text-emerald-300">
              {walletBalance.toLocaleString()} XAF
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-7 space-y-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <h1 className="text-xl font-extrabold text-white">Checkout</h1>
          </div>

          <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 space-y-3 text-xs sm:text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Platform</span>
              <span className="font-bold text-white">{platform?.name || 'Selected Platform'}</span>
            </div>

            {directory && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Directory</span>
                <span className="font-bold text-white">{directory.name}</span>
              </div>
            )}

            {tier && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Age Tier</span>
                <span className="font-bold text-emerald-300">{tier.label}</span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400">Available in Stock</span>
              <span className={`font-bold ${hasStock ? 'text-emerald-400' : 'text-red-400'}`}>
                {availableStock}
              </span>
            </div>

            <div className="border-t border-slate-800 pt-3 flex items-center justify-between gap-2">
              <span className="text-slate-300 font-semibold">Total Price</span>
              <span className="text-base sm:text-lg font-extrabold text-emerald-400">
                {totalPrice.toLocaleString()} XAF
              </span>
            </div>
          </div>

          {/* Step 1 Check: Wallet Balance */}
          {!hasEnoughBalance && (
            <div className="rounded-xl bg-red-600 border border-red-500 p-3.5 text-xs sm:text-sm text-white flex items-center justify-between gap-3 font-bold">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>insufficient balance to continue purchace</span>
              </div>
              <button
                type="button"
                onClick={() => router.push('/dashboard')}
                className="px-3 py-1.5 rounded-lg bg-white text-red-700 font-extrabold text-xs shrink-0 cursor-pointer"
              >
                Top Up
              </button>
            </div>
          )}

          {/* Step 2 Check: Stock (only when balance is enough) */}
          {hasEnoughBalance && !hasStock && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-500/40 p-3.5 text-xs sm:text-sm text-amber-200 flex items-center gap-2 font-semibold">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Out of Stock for this selected directory or platform.</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 p-3.5 text-xs sm:text-sm text-red-200 flex items-center justify-between gap-2 font-semibold">
              <span>{errorMsg}</span>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="p-1 hover:opacity-80 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {!hasEnoughBalance ? (
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="w-full py-3.5 px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-sm transition cursor-pointer active:scale-[0.98]"
            >
              insufficient balance to continue purchace
            </button>
          ) : !hasStock ? (
            <button
              type="button"
              disabled
              className="w-full py-3.5 px-4 rounded-xl bg-slate-800 text-slate-400 font-bold text-sm cursor-not-allowed"
            >
              Out of Stock
            </button>
          ) : (
            <button
              type="button"
              disabled={proceeding}
              onClick={handleProceedWithPurchase}
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm transition flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
            >
              {proceeding && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{proceeding ? 'Opening Fapshi...' : 'Proceed with purchace'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
          <span className="text-sm">Loading checkout...</span>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}