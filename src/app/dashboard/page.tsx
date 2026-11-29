'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  Wallet,
  Plus,
  ShoppingBag,
  BookOpen,
  History,
  LogOut,
  CheckCircle2,
  Copy,
  Check,
  X,
  Loader2,
  Sparkles,
  RefreshCw,
  PackageX,
  Phone,
  MessageCircle,
} from 'lucide-react';

// Replace with your Pro Social Vault WhatsApp number (country code + number, no '+' or spaces)
const SUPPORT_WHATSAPP_NUMBER = '237673275906';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  wallet_balance: number;
}

interface Platform {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
}

interface AgeTier {
  id: string;
  platform_id: string;
  label: string;
  price_xaf: number;
  description: string | null;
}

interface PurchasedAccount {
  id: string;
  platform_id: string;
  age_tier_id: string;
  credentials: Record<string, string>;
  purchased_at: string | null;
  platforms?: { name: string } | null;
  age_tiers?: { label: string } | null;
}

interface TransactionItem {
  id: string;
  type: 'topup' | 'purchase';
  amount_xaf: number;
  status: 'pending' | 'successful' | 'failed';
  created_at: string;
  metadata: Record<string, unknown> | null;
}

interface PurchasePopupData {
  account_id: string;
  platform: string;
  tier: string;
  credentials: Record<string, string>;
}

function ClientDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [ageTiers, setAgeTiers] = useState<AgeTier[]>([]);
  const [stockCounts, setStockCounts] = useState<Record<string, number>>({});
  const [library, setLibrary] = useState<PurchasedAccount[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);

  const [selectedPlatformId, setSelectedPlatformId] = useState<string>('');
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'store' | 'library' | 'transactions'>('store');

  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [verifyingTopup, setVerifyingTopup] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Top-up modal state
  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState<string>('2000');
  const [initiatingTopup, setInitiatingTopup] = useState(false);

  // 24/7 WhatsApp support confirmation pop-up state
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  // Credential pop-up modal state
  const [purchasePopup, setPurchasePopup] = useState<PurchasePopupData | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push('/login');
      return;
    }

    const [
      { data: profileData },
      { data: platformsData },
      { data: tiersData },
      { data: countsData },
      { data: libraryData },
      { data: txData },
    ] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).single(),
      supabase.from('platforms').select('*').eq('is_active', true).order('name'),
      supabase.from('age_tiers').select('*').order('price_xaf', { ascending: true }),
      supabase.rpc('get_available_tier_counts'),
      supabase
        .from('account_inventory')
        .select('id, platform_id, age_tier_id, credentials, purchased_at, platforms(name), age_tiers(label)')
        .eq('buyer_id', user.id)
        .eq('status', 'sold')
        .order('purchased_at', { ascending: false }),
      supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (profileData) {
      setProfile({
        ...profileData,
        wallet_balance: Number(profileData.wallet_balance || 0),
      });
    }

    const activePlatforms = (platformsData || []) as Platform[];
    setPlatforms(activePlatforms);

    const allTiers = (tiersData || []) as AgeTier[];
    setAgeTiers(allTiers);

    const countMap: Record<string, number> = {};
    for (const row of (countsData || []) as { age_tier_id: string; available_count: number }[]) {
      countMap[row.age_tier_id] = Math.max(0, Number(row.available_count || 0));
    }
    setStockCounts(countMap);

    setLibrary((libraryData || []) as unknown as PurchasedAccount[]);
    setTransactions((txData || []) as TransactionItem[]);

    if (activePlatforms.length > 0) {
      setSelectedPlatformId((prev) =>
        prev && activePlatforms.some((p) => p.id === prev) ? prev : activePlatforms[0].id
      );
    } else {
      setSelectedPlatformId('');
    }

    setLoading(false);
  }, [router, supabase]);

  const verifyPendingTopups = useCallback(
    async (showFeedback = false) => {
      setVerifyingTopup(true);
      try {
        const res = await fetch('/api/topup/verify', { method: 'POST' });
        const data = await res.json();
        await loadDashboardData();
        if (showFeedback && data?.updated > 0) {
          setBannerSuccess('Payment confirmed! Your wallet balance has been updated.');
        }
      } catch {
        if (showFeedback) {
          setBannerError('Could not verify payment status right now.');
        }
      } finally {
        setVerifyingTopup(false);
      }
    },
    [loadDashboardData]
  );

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useEffect(() => {
    if (searchParams.get('topup') === 'checking') {
      verifyPendingTopups(true);
    }
  }, [searchParams, verifyPendingTopups]);

  const tiersForPlatform = ageTiers.filter((t) => t.platform_id === selectedPlatformId);

  useEffect(() => {
    if (tiersForPlatform.length > 0) {
      if (!tiersForPlatform.some((t) => t.id === selectedTierId)) {
        setSelectedTierId(tiersForPlatform[0].id);
      }
    } else {
      setSelectedTierId('');
    }
  }, [selectedPlatformId, tiersForPlatform, selectedTierId]);

  const selectedPlatform = platforms.find((p) => p.id === selectedPlatformId) || null;
  const selectedTier = tiersForPlatform.find((t) => t.id === selectedTierId) || null;
  const selectedTierStock = selectedTier ? Math.max(0, Number(stockCounts[selectedTier.id] ?? 0)) : 0;

  const walletBalance = Number(profile?.wallet_balance ?? 0);
  const tierPrice = Number(selectedTier?.price_xaf ?? 0);

  // Hard out-of-stock check: remains unclickable even when walletBalance >= tierPrice
  const isOutOfStock = !selectedTier || selectedTierStock <= 0;
  const hasInsufficientBalance = Boolean(selectedTier) && walletBalance < tierPrice;
  const isPurchaseButtonDisabled =
    !selectedTier || isOutOfStock || hasInsufficientBalance || buying;

  const handleProceedToWhatsAppSupport = () => {
    const cleanPhone = SUPPORT_WHATSAPP_NUMBER.replace(/\D/g, '');
    const clientIdentifier = profile?.email ? ` (${profile.email})` : '';
    const message = encodeURIComponent(
      `Hello Pro Social Vault Support${clientIdentifier}, I need assistance with an account login or technical issue.`
    );
    const whatsappUrl = `https://wa.me/${cleanPhone}?text=${message}`;
    setSupportModalOpen(false);
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  const handleTopupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    const numericAmount = Number(topupAmount);

    if (!Number.isFinite(numericAmount) || numericAmount < 100) {
      setBannerError('Please enter at least 100 XAF.');
      return;
    }

    setInitiatingTopup(true);
    try {
      const res = await fetch('/api/topup/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: numericAmount }),
      });

      const data = await res.json();
      if (!res.ok || !data?.paymentUrl) {
        setBannerError(data?.error || 'Failed to start Fapshi payment.');
        setInitiatingTopup(false);
        return;
      }

      window.location.href = data.paymentUrl;
    } catch {
      setBannerError('Network error while starting Fapshi checkout.');
      setInitiatingTopup(false);
    }
  };

  const handlePurchase = async () => {
    if (!selectedTier || isOutOfStock) {
      setBannerError('This account tier is out of stock (0 available).');
      return;
    }

    if (hasInsufficientBalance) {
      setBannerError('Insufficient wallet balance. Top up via Fapshi first.');
      return;
    }

    setBannerError(null);
    setBannerSuccess(null);
    setBuying(true);

    try {
      const { data, error } = await supabase.rpc('purchase_social_account', {
        p_age_tier_id: selectedTier.id,
      });

      if (error) {
        setBannerError(error.message || 'Could not complete purchase.');
        await loadDashboardData();
        return;
      }

      const result = data as PurchasePopupData;
      setPurchasePopup(result);
      await loadDashboardData();
    } catch {
      setBannerError('Unexpected error during purchase.');
    } finally {
      setBuying(false);
    }
  };

  const handleCopyValue = async (key: string, value: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400 shrink-0" />
        <span className="text-sm">Loading your dashboard...</span>
      </div>
    );
  }

  const displayName = profile?.full_name || profile?.email?.split('@')[0] || 'Client';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/75 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 font-bold text-base sm:text-lg min-w-0">
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 shrink-0" />
            <span className="truncate">SocialVault</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
              Client Area
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-950 border border-slate-800 px-2.5 sm:px-3.5 py-1.5 rounded-xl">
              <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs text-slate-400 hidden sm:inline">Balance:</span>
              <span className="text-xs sm:text-sm font-bold text-emerald-400 whitespace-nowrap">
                {walletBalance.toLocaleString()} XAF
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Welcoming Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-emerald-500/15 via-slate-900 to-slate-900 border border-emerald-500/25 p-5 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Welcome back</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold text-white break-words">
              Welcome, {displayName}!
            </h1>
            <p className="text-xs sm:text-base text-slate-300 mt-1.5 max-w-2xl leading-relaxed">
              Top up your wallet via MTN or Orange Money with Fapshi, pick your platform and account age,
              and get instant login credentials delivered straight to your screen and personal library.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={() => setTopupModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Top Up Wallet</span>
            </button>
            <button
              type="button"
              onClick={() => verifyPendingTopups(true)}
              disabled={verifyingTopup}
              className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${verifyingTopup ? 'animate-spin' : ''}`} />
              <span>Verify Payment</span>
            </button>
            <button
              type="button"
              onClick={() => setSupportModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-emerald-500/40 text-emerald-300 font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>24/7 Support</span>
            </button>
          </div>
        </section>

        {/* Alerts */}
        {bannerError && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs sm:text-sm flex items-start sm:items-center justify-between gap-3">
            <span className="break-words">{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="text-red-400 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {bannerSuccess && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm flex items-start sm:items-center justify-between gap-3">
            <span className="flex items-start sm:items-center gap-2 break-words">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
              <span>{bannerSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setBannerSuccess(null)}
              className="text-emerald-400 hover:text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('store')}
            className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0 ${
              activeTab === 'store'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Buy Accounts</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('library')}
            className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0 ${
              activeTab === 'library'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>My Library ({library.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('transactions')}
            className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0 ${
              activeTab === 'transactions'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Transactions</span>
          </button>
        </div>

        {/* TAB 1: STORE (Select Platform -> Select Age -> Buy) */}
        {activeTab === 'store' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-5 sm:space-y-6 min-w-0">
              {/* Step 1: Select Social Media Platform */}
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 sm:p-6">
                <h2 className="text-sm sm:text-base font-bold text-white mb-1">
                  1. Choose Social Media Platform
                </h2>
                <p className="text-xs text-slate-400 mb-4">
                  Select the platform you want an account for.
                </p>

                {platforms.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    No platforms are available yet. Please check back soon.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {platforms.map((platform) => {
                      const active = platform.id === selectedPlatformId;
                      return (
                        <button
                          key={platform.id}
                          type="button"
                          onClick={() => setSelectedPlatformId(platform.id)}
                          className={`p-3.5 sm:p-4 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="font-semibold text-sm break-words">{platform.name}</div>
                          {platform.description && (
                            <div className="text-xs text-slate-400 mt-1 line-clamp-2 break-words">
                              {platform.description}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Step 2: Select Account Age Tier */}
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 sm:p-6">
                <h2 className="text-sm sm:text-base font-bold text-white mb-1">
                  2. Select Account Age
                </h2>
                <p className="text-xs text-slate-400 mb-4">
                  Choose how old you want the {selectedPlatform?.name || 'selected'} account to be.
                </p>

                {tiersForPlatform.length === 0 ? (
                  <p className="text-sm text-slate-400 py-6 text-center">
                    No age tiers configured for this platform yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tiersForPlatform.map((tier) => {
                      const count = Math.max(0, Number(stockCounts[tier.id] ?? 0));
                      const isSelected = tier.id === selectedTierId;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setSelectedTierId(tier.id)}
                          className={`p-3.5 sm:p-4 rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-sm break-words">{tier.label}</span>
                            <span className="text-xs sm:text-sm font-extrabold text-emerald-400 whitespace-nowrap shrink-0">
                              {Number(tier.price_xaf).toLocaleString()} XAF
                            </span>
                          </div>
                          {tier.description && (
                            <p className="text-xs text-slate-400 mt-1 break-words">{tier.description}</p>
                          )}
                          <div className="mt-2.5 text-xs">
                            {count > 0 ? (
                              <span className="text-emerald-400 font-medium">
                                {count} available
                              </span>
                            ) : (
                              <span className="text-red-400 font-medium">0 in stock</span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Step 3: Order Summary & Instant Purchase */}
            <aside className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 lg:sticky lg:top-24 space-y-4 sm:space-y-5 min-w-0">
              <h2 className="text-base font-bold text-white">Order Summary</h2>

              <div className="space-y-2.5 sm:space-y-3 text-xs sm:text-sm border-b border-slate-800 pb-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Platform</span>
                  <span className="font-semibold text-white text-right break-words">
                    {selectedPlatform?.name || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Account Age</span>
                  <span className="font-semibold text-white text-right break-words">
                    {selectedTier?.label || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">Availability</span>
                  <span
                    className={
                      selectedTierStock > 0
                        ? 'text-emerald-400 font-medium whitespace-nowrap'
                        : 'text-red-400 font-semibold whitespace-nowrap'
                    }
                  >
                    {selectedTier ? `${selectedTierStock} in stock` : '0 in stock'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-sm sm:text-base">
                  <span className="font-semibold text-slate-200">Total</span>
                  <span className="font-extrabold text-emerald-400 whitespace-nowrap">
                    {selectedTier ? `${tierPrice.toLocaleString()} XAF` : '0 XAF'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 sm:p-3.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-400">Your Wallet Balance</span>
                <span className="font-bold text-white whitespace-nowrap">
                  {walletBalance.toLocaleString()} XAF
                </span>
              </div>

              {selectedTier && isOutOfStock ? (
                <div className="w-full py-2.5 px-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-300 font-semibold text-xs text-center flex items-center justify-center gap-1.5">
                  <PackageX className="w-4 h-4 shrink-0" />
                  <span>Out of stock — Cannot purchase even with wallet funds</span>
                </div>
              ) : (
                hasInsufficientBalance && (
                  <button
                    type="button"
                    onClick={() => setTopupModalOpen(true)}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-semibold text-xs transition cursor-pointer"
                  >
                    Insufficient balance — Top Up via Fapshi
                  </button>
                )
              )}

              <button
                type="button"
                disabled={isPurchaseButtonDisabled}
                aria-disabled={isPurchaseButtonDisabled}
                onClick={handlePurchase}
                className="w-full py-3 sm:py-3.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:border disabled:border-slate-700 disabled:opacity-70 disabled:pointer-events-none disabled:cursor-not-allowed text-slate-950 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {buying && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>
                  {isOutOfStock
                    ? 'Out of Stock — Unavailable'
                    : buying
                      ? 'Processing...'
                      : 'Pay & Get Login'}
                </span>
              </button>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Once confirmed, your login credentials appear immediately in a pop-up and are permanently
                saved in <strong>My Library</strong>. Each account is sold strictly once.
              </p>
            </aside>
          </div>
        )}

        {/* TAB 2: MY LIBRARY */}
        {activeTab === 'library' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">My Purchased Accounts Library</h2>
              <p className="text-xs text-slate-400">
                All accounts you have purchased are stored here exclusively for you.
              </p>
            </div>

            {library.length === 0 ? (
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-8 sm:p-10 text-center space-y-3">
                <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-medium text-slate-300">Your library is empty</p>
                <p className="text-xs text-slate-400">
                  Purchase an account from the store tab and your login details will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {library.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-5 space-y-3 min-w-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-bold text-white text-sm sm:text-base break-words">
                          {item.platforms?.name || 'Social Account'}
                        </span>
                        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          {item.age_tiers?.label || 'Aged'}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400 shrink-0">
                        {item.purchased_at
                          ? new Date(item.purchased_at).toLocaleDateString()
                          : ''}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {Object.entries(item.credentials || {}).map(([key, val]) => (
                        <div
                          key={key}
                          className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800/90 px-3 py-2 rounded-xl text-xs"
                        >
                          <div className="min-w-0">
                            <span className="text-slate-400 capitalize mr-2">{key}:</span>
                            <span className="font-mono text-white break-all">{String(val)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyValue(`${item.id}-${key}`, String(val))}
                            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 shrink-0 cursor-pointer"
                            title={`Copy ${key}`}
                          >
                            {copiedField === `${item.id}-${key}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: TRANSACTIONS */}
        {activeTab === 'transactions' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800">
              <h2 className="text-sm sm:text-base font-bold text-white">Wallet & Purchase History</h2>
            </div>
            {transactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No transactions yet.</div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white capitalize">
                        {tx.type === 'topup' ? 'Wallet Top-up (Fapshi)' : 'Account Purchase'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {new Date(tx.created_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div
                        className={`font-bold ${
                          tx.type === 'topup' ? 'text-emerald-400' : 'text-slate-200'
                        }`}
                      >
                        {tx.type === 'topup' ? '+' : '-'}
                        {Number(tx.amount_xaf).toLocaleString()} XAF
                      </div>
                      <div
                        className={`text-xs capitalize ${
                          tx.status === 'successful'
                            ? 'text-emerald-400'
                            : tx.status === 'failed'
                              ? 'text-red-400'
                              : 'text-amber-400'
                        }`}
                      >
                        {tx.status}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* 24/7 SUPPORT CONFIRMATION POP-UP */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-base sm:text-lg">
                <Phone className="w-5 h-5 shrink-0" />
                <span>24/7 Support Team</span>
              </div>
              <button
                type="button"
                onClick={() => setSupportModalOpen(false)}
                aria-label="Close support dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              You should proceed to chat with our support team on WhatsApp if you have any{' '}
              <strong className="text-white">account login</strong> or{' '}
              <strong className="text-white">technical issues</strong>.
            </p>

            <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-400">
              Contact: <strong className="text-white">Pro Social Vault</strong> —
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSupportModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleProceedToWhatsAppSupport}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Proceed to WhatsApp Chat</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOP-UP MODAL (Fapshi) */}
      {topupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 sm:space-y-5 my-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base sm:text-lg font-bold text-white">Top Up Wallet (XAF)</h3>
              <button
                type="button"
                onClick={() => setTopupModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Pay securely via MTN Mobile Money or Orange Money through Fapshi. Once approved, your
              wallet balance updates automatically.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[1000, 2500, 5000, 10000, 25000, 50000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTopupAmount(String(preset))}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    Number(topupAmount) === preset
                      ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {preset.toLocaleString()} XAF
                </button>
              ))}
            </div>

            <form onSubmit={handleTopupSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Custom Amount (XAF, min 100)
                </label>
                <input
                  type="number"
                  min={100}
                  step={1}
                  required
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={initiatingTopup}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {initiatingTopup && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>{initiatingTopup ? 'Redirecting to Fapshi...' : 'Continue with Fapshi'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PURCHASE CREDENTIALS POP-UP */}
      {purchasePopup && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-500/40 p-5 sm:p-6 space-y-4 my-auto">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm sm:text-base">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>Account Delivered</span>
              </div>
              <button
                type="button"
                onClick={() => setPurchasePopup(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300">
              {purchasePopup.platform} ({purchasePopup.tier}) — also saved in <strong>My Library</strong>.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {Object.entries(purchasePopup.credentials || {}).map(([key, val]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800 px-3 py-2.5 rounded-xl text-xs"
                >
                  <div className="min-w-0">
                    <span className="text-slate-400 capitalize mr-2">{key}:</span>
                    <span className="font-mono text-white break-all">{String(val)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyValue(`popup-${key}`, String(val))}
                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 shrink-0 cursor-pointer"
                  >
                    {copiedField === `popup-${key}` ? (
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
              onClick={() => setPurchasePopup(null)}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ClientDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-400 shrink-0" />
          <span className="text-sm">Loading your dashboard...</span>
        </div>
      }
    >
      <ClientDashboardContent />
    </Suspense>
  );
}