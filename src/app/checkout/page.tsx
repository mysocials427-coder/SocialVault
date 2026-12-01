'use client';

import { useEffect, useState, useCallback, Suspense, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  Wallet,
  ArrowLeft,
  Loader2,
  X,
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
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
  const loadedKeyRef = useRef<string>('');

  const platformId = searchParams.get('platformId') || '';
  const directoryId = searchParams.get('directoryId') || '';
  const tierId = searchParams.get('tierId') || '';
  const priceParam = searchParams.get('priceXaf') || '';
  const selectionKey = `${platformId}|${directoryId}|${tierId}|${priceParam}`;

  const [loading, setLoading] = useState(true);
  const [proceeding, setProceeding] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [platform, setPlatform] = useState<Platform | null>(null);
  const [directory, setDirectory] = useState<PlatformDirectory | null>(null);
  const [tier, setTier] = useState<AgeTier | null>(null);
  const [availableStock, setAvailableStock] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [deliveredLogin, setDeliveredLogin] = useState<{
    title: string;
    credentials: Record<string, string>;
  } | null>(null);

  const loadCheckoutData = useCallback(
    async (isBackground = false) => {
      if (!isBackground) {
        setLoading(true);
      }
      setErrorMsg(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const [
        { data: profileData },
        { data: platData },
        { data: dirData },
        { data: tierData },
        { data: rpcCount },
        { data: directInv },
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        platformId
          ? supabase.from('platforms').select('*').eq('id', platformId).maybeSingle()
          : Promise.resolve({ data: null }),
        directoryId
          ? supabase.from('platform_directories').select('*').eq('id', directoryId).maybeSingle()
          : Promise.resolve({ data: null }),
        tierId
          ? supabase.from('age_tiers').select('*').eq('id', tierId).maybeSingle()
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
      setDirectory((dirData as PlatformDirectory | null) || null);
      setTier((tierData as AgeTier | null) || null);

      const availRows = (
        (directInv || []) as {
          id: string;
          directory_id?: string | null;
          age_tier_id?: string | null;
          status?: string | null;
        }[]
      ).filter((r) => (r.status || '').toLowerCase() === 'available');

      let scopedCount = availRows.length;
      if (tierId) {
        scopedCount = availRows.filter((r) => r.age_tier_id === tierId).length;
      } else if (directoryId) {
        scopedCount = availRows.filter((r) => r.directory_id === directoryId).length;
      }

      const numericRpc = typeof rpcCount === 'number' ? rpcCount : Number(rpcCount || 0);
      setAvailableStock(Math.max(numericRpc, scopedCount));
      setLoading(false);
    },
    [supabase, router, platformId, directoryId, tierId]
  );

  useEffect(() => {
    const alreadyLoaded = loadedKeyRef.current === selectionKey;
    loadedKeyRef.current = selectionKey;
    setDeliveredLogin(null);
    void loadCheckoutData(alreadyLoaded);
  }, [selectionKey, loadCheckoutData]);

  useEffect(() => {
    const channel = supabase
      .channel('checkout-live-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'account_inventory' },
        () => {
          void loadCheckoutData(true);
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void loadCheckoutData(true);
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, loadCheckoutData]);

  const totalPrice = (() => {
    if (tier && Number(tier.price_xaf) > 0) return Number(tier.price_xaf);
    if (directory && Number(directory.price_xaf) > 0) return Number(directory.price_xaf);
    if (platform && Number(platform.direct_price_xaf) > 0) return Number(platform.direct_price_xaf);
    const parsedParam = Number(priceParam);
    if (Number.isFinite(parsedParam) && parsedParam > 0) return parsedParam;
    return 0;
  })();

  const walletBalance = Number(profile?.wallet_balance ?? 0);
  const hasValidPrice = totalPrice > 0;
  const hasEnoughBalance = hasValidPrice && walletBalance >= totalPrice;
  const hasStock = availableStock > 0;

  const handleProceedWithPurchase = async () => {
    setErrorMsg(null);

    if (!hasValidPrice) {
      setErrorMsg('Price is not set for this item.');
      return;
    }

    if (!hasEnoughBalance) {
      setErrorMsg('insufficient balance to continue purchace');
      return;
    }

    if (!hasStock) {
      setErrorMsg('Out of Stock');
      return;
    }

    setProceeding(true);
    try {
      const { data: rpcResult, error: rpcError } = await supabase.rpc(
        'purchase_account_from_wallet',
        {
          p_platform_id: platformId,
          p_directory_id: directoryId || null,
          p_tier_id: tierId || null,
          p_price_xaf: totalPrice,
        }
      );

      if (rpcError) {
        setErrorMsg(rpcError.message || 'Could not complete wallet purchase.');
        return;
      }

      const payload = (rpcResult || {}) as {
        new_balance?: number;
        credentials?: Record<string, string>;
      };

      const nextBal =
        typeof payload.new_balance === 'number'
          ? Number(payload.new_balance)
          : Math.max(0, walletBalance - totalPrice);

      setProfile((prev) => (prev ? { ...prev, wallet_balance: nextBal } : prev));
      setAvailableStock((prev) => Math.max(0, prev - 1));

      if (payload.credentials && typeof payload.credentials === 'object') {
        const label = [platform?.name, directory?.name, tier?.label].filter(Boolean).join(' • ');
        setDeliveredLogin({
          title: label || 'Account Delivered',
          credentials: payload.credentials,
        });
      } else {
        router.push('/dashboard?tab=library');
      }
    } catch {
      setErrorMsg('Could not process wallet purchase.');
    } finally {
      setProceeding(false);
    }
  };

  const handleCopy = async (key: string, val: string) => {
    await navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const goToLibrarySmoothly = () => {
    setDeliveredLogin(null);
    router.push('/dashboard?tab=library');
  };

  if (loading && !platform && !profile) {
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
              <span>{proceeding ? 'Completing Purchase...' : 'Proceed with purchace'}</span>
            </button>
          )}
        </div>
      </div>

      {deliveredLogin && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-base">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{deliveredLogin.title || 'Account Delivered'}</span>
              </div>
              <button
                type="button"
                onClick={goToLibrarySmoothly}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Your wallet has been updated. Closing this window opens your Library with the saved credentials.
            </p>

            <div className="space-y-2">
              {Object.entries(deliveredLogin.credentials).map(([key, val]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 px-3 py-2.5 rounded-xl text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-slate-400 capitalize mr-2">{key}:</span>
                    <span className="font-mono text-white break-all">{String(val)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(key, String(val))}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
                  >
                    {copiedKey === key ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={goToLibrarySmoothly}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer active:scale-[0.98]"
            >
              Close &amp; Go to Library
            </button>
          </div>
        </div>
      )}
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