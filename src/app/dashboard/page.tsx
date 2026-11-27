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
} from 'lucide-react';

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
      countMap[row.age_tier_id] = Number(row.available_count);
    }
    setStockCounts(countMap);

    setLibrary((libraryData || []) as unknown as PurchasedAccount[]);
    setTransactions((txData || []) as TransactionItem[]);

    if (activePlatforms.length > 0) {
      setSelectedPlatformId((prev) =>
        prev && activePlatforms.some((p) => p.id === prev) ? prev : activePlatforms[0].id
      );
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
  }, [selectedPlatformId, ageTiers, selectedTierId]);

  const selectedPlatform = platforms.find((p) => p.id === selectedPlatformId) || null;
  const selectedTier = tiersForPlatform.find((t) => t.id === selectedTierId) || null;
  const selectedTierStock = selectedTier ? stockCounts[selectedTier.id] || 0 : 0;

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
    if (!selectedTier) return;
    setBannerError(null);
    setBannerSuccess(null);
    setBuying(true);

    try {
      const { data, error } = await supabase.rpc('purchase_social_account', {
        p_age_tier_id: selectedTier.id,
      });

      if (error) {
        setBannerError(error.message || 'Could not complete purchase.');
        setBuying(false);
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
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center gap-2">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400" />
        <span>Loading your dashboard...</span>
      </div>
    );
  }

  const displayName = profile?.full_name || profile?.email?.split('@')[0] || 'Client';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 font-bold text-lg">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <span>SocialVault</span>
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              Client Area
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 px-3.5 py-1.5 rounded-xl">
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span className="text-xs text-slate-400 hidden sm:inline">Balance:</span>
              <span className="text-sm font-bold text-emerald-400">
                {(profile?.wallet_balance ?? 0).toLocaleString()} XAF
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setBannerError(null);
                setTopupModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs sm:text-sm px-3.5 py-2 rounded-xl transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Top Up</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Welcoming Banner */}
        <section className="rounded-2xl bg-gradient-to-r from-emerald-500/15 via-slate-900 to-slate-900 border border-emerald-500/25 p-6 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 uppercase tracking-wider mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Welcome back</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
              Welcome, {displayName}!
            </h1>
            <p className="text-sm sm:text-base text-slate-300 mt-1.5 max-w-2xl">
              Top up your wallet via MTN or Orange Money with Fapshi, pick your platform and account age,
              and get instant login credentials delivered straight to your screen and personal library.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setTopupModalOpen(true)}
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2.5 rounded-xl text-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Top Up Wallet
            </button>
            <button
              type="button"
              onClick={() => verifyPendingTopups(true)}
              disabled={verifyingTopup}
              className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 font-medium px-4 py-2.5 rounded-xl text-sm transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${verifyingTopup ? 'animate-spin' : ''}`} />
              <span>Verify Payment</span>
            </button>
          </div>
        </section>

        {/* Alerts */}
        {bannerError && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm flex items-center justify-between">
            <span>{bannerError}</span>
            <button onClick={() => setBannerError(null)} className="text-red-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {bannerSuccess && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-center justify-between">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              {bannerSuccess}
            </span>
            <button onClick={() => setBannerSuccess(null)} className="text-emerald-400 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('store')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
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
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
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
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition cursor-pointer ${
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
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              {/* Step 1: Select Social Media Platform */}
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-6">
                <h2 className="text-base font-bold text-white mb-1">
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
                  <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {platforms.map((platform) => {
                      const active = platform.id === selectedPlatformId;
                      return (
                        <button
                          key={platform.id}
                          type="button"
                          onClick={() => setSelectedPlatformId(platform.id)}
                          className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="font-semibold text-sm">{platform.name}</div>
                          {platform.description && (
                            <div className="text-xs text-slate-400 mt-1 line-clamp-2">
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
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-6">
                <h2 className="text-base font-bold text-white mb-1">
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
                  <div className="grid sm:grid-cols-2 gap-3">
                    {tiersForPlatform.map((tier) => {
                      const count = stockCounts[tier.id] || 0;
                      const isSelected = tier.id === selectedTierId;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => setSelectedTierId(tier.id)}
                          className={`p-4 rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-500/15 border-emerald-500 text-white'
                              : 'bg-slate-950/70 border-slate-800 text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm">{tier.label}</span>
                            <span className="text-sm font-extrabold text-emerald-400">
                              {Number(tier.price_xaf).toLocaleString()} XAF
                            </span>
                          </div>
                          {tier.description && (
                            <p className="text-xs text-slate-400 mt-1">{tier.description}</p>
                          )}
                          <div className="mt-2.5 text-xs">
                            {count > 0 ? (
                              <span className="text-emerald-400 font-medium">
                                {count} available
                              </span>
                            ) : (
                              <span className="text-red-400 font-medium">Out of stock</span>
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
            <aside className="rounded-2xl bg-slate-900 border border-slate-800 p-6 h-fit space-y-5">
              <h2 className="text-base font-bold text-white">Order Summary</h2>

              <div className="space-y-3 text-sm border-b border-slate-800 pb-4">
                <div className="flex justify-between">
                  <span className="text-slate-400">Platform</span>
                  <span className="font-semibold text-white">
                    {selectedPlatform?.name || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Account Age</span>
                  <span className="font-semibold text-white">
                    {selectedTier?.label || '—'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Availability</span>
                  <span className={selectedTierStock > 0 ? 'text-emerald-400 font-medium' : 'text-red-400 font-medium'}>
                    {selectedTier ? `${selectedTierStock} in stock` : '—'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-800/80 text-base">
                  <span className="font-semibold text-slate-200">Total</span>
                  <span className="font-extrabold text-emerald-400">
                    {selectedTier ? `${Number(selectedTier.price_xaf).toLocaleString()} XAF` : '0 XAF'}
                  </span>
                </div>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3.5 flex items-center justify-between text-xs">
                <span className="text-slate-400">Your Wallet Balance</span>
                <span className="font-bold text-white">
                  {(profile?.wallet_balance ?? 0).toLocaleString()} XAF
                </span>
              </div>

              {selectedTier && (profile?.wallet_balance ?? 0) < Number(selectedTier.price_xaf) && (
                <button
                  type="button"
                  onClick={() => setTopupModalOpen(true)}
                  className="w-full py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-semibold text-xs transition cursor-pointer"
                >
                  Insufficient balance — Top Up via Fapshi
                </button>
              )}

              <button
                type="button"
                disabled={
                  !selectedTier ||
                  selectedTierStock <= 0 ||
                  buying ||
                  (profile?.wallet_balance ?? 0) < Number(selectedTier?.price_xaf || 0)
                }
                onClick={handlePurchase}
                className="w-full py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {buying && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{buying ? 'Processing...' : 'Pay & Get Login'}</span>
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
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white">My Purchased Accounts Library</h2>
                <p className="text-xs text-slate-400">
                  All accounts you have purchased are stored here exclusively for you.
                </p>
              </div>
            </div>

            {library.length === 0 ? (
              <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-10 text-center space-y-3">
                <BookOpen className="w-8 h-8 text-slate-500 mx-auto" />
                <p className="text-sm font-medium text-slate-300">Your library is empty</p>
                <p className="text-xs text-slate-400">
                  Purchase an account from the store tab and your login details will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {library.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                      <div>
                        <span className="font-bold text-white text-base">
                          {item.platforms?.name || 'Social Account'}
                        </span>
                        <span className="ml-2 text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                          {item.age_tiers?.label || 'Aged'}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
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
            <div className="p-5 border-b border-slate-800">
              <h2 className="text-base font-bold text-white">Wallet & Purchase History</h2>
            </div>
            {transactions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">No transactions yet.</div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div>
                      <div className="font-semibold text-white capitalize">
                        {tx.type === 'topup' ? 'Wallet Top-up (Fapshi)' : 'Account Purchase'}
                      </div>
                      <div className="text-xs text-slate-400">
                        {new Date(tx.created_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right">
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

      {/* TOP-UP MODAL (Fapshi) */}
      {topupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Top Up Wallet (XAF)</h3>
              <button
                type="button"
                onClick={() => setTopupModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Pay securely via MTN Mobile Money or Orange Money through Fapshi. Once approved, your
              wallet balance updates automatically.
            </p>

            <div className="grid grid-cols-3 gap-2">
              {[1000, 2500, 5000, 10000, 25000, 50000].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setTopupAmount(String(preset))}
                  className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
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
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                type="submit"
                disabled={initiatingTopup}
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {initiatingTopup && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{initiatingTopup ? 'Redirecting to Fapshi...' : 'Continue to Fapshi'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* INSTANT CREDENTIAL POP-UP MODAL */}
      {purchasePopup && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-emerald-500/40 p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-lg font-extrabold text-white">Payment Approved — Login Ready!</h3>
                  <p className="text-xs text-slate-400">
                    {purchasePopup.platform} • {purchasePopup.tier}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPurchasePopup(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-xs text-emerald-200 leading-relaxed">
              Your login details are shown below and have also been saved to{' '}
              <strong>My Library</strong> so you can view them anytime. This account has been removed
              from public inventory and belongs exclusively to you.
            </div>

            <div className="space-y-2.5">
              {Object.entries(purchasePopup.credentials || {}).map(([key, val]) => (
                <div
                  key={key}
                  className="flex items-center justify-between gap-3 bg-slate-950 border border-slate-800 px-3.5 py-2.5 rounded-xl text-xs"
                >
                  <div className="min-w-0">
                    <span className="text-slate-400 capitalize mr-2">{key}:</span>
                    <span className="font-mono font-semibold text-white break-all">{String(val)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyValue(`popup-${key}`, String(val))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0 cursor-pointer"
                  >
                    {copiedField === `popup-${key}` ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('library');
                  setPurchasePopup(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition cursor-pointer"
              >
                Open My Library
              </button>
              <button
                type="button"
                onClick={() => setPurchasePopup(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center">
          Loading dashboard...
        </div>
      }
    >
      <ClientDashboardContent />
    </Suspense>
  );
}