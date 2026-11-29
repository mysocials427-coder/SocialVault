'use client';

import { useEffect, useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ForgotPasswordModal from '@/components/ForgotPasswordModal';
import {
  ShieldCheck,
  Wallet,
  Plus,
  ShoppingBag,
  BookOpen,
  History,
  Settings,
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
  Eye,
  EyeOff,
  Moon,
  Sun,
  User,
  KeyRound,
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
  const [activeTab, setActiveTab] = useState<'store' | 'library' | 'transactions' | 'settings'>('store');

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

  // Settings tab state: theme, name, old+new+confirm password, and email-code forgot password modal
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [fullNameInput, setFullNameInput] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<string | null>(null);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [forgotModalOpen, setForgotModalOpen] = useState(false);

  const applyTheme = useCallback((nextTheme: 'dark' | 'light') => {
    const root = document.documentElement;
    if (nextTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('socialvault_theme');
    if (saved === 'light' || saved === 'dark') {
      setTheme(saved);
      applyTheme(saved);
    } else {
      applyTheme('dark');
    }
  }, [applyTheme]);

  const handleThemeChange = (nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    localStorage.setItem('socialvault_theme', nextTheme);
    applyTheme(nextTheme);
  };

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
      const normalizedProfile: Profile = {
        ...profileData,
        wallet_balance: Number(profileData.wallet_balance || 0),
      };
      setProfile(normalizedProfile);
      setFullNameInput(
        normalizedProfile.full_name ||
          (user.user_metadata?.full_name as string | undefined) ||
          ''
      );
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

  const handleNameSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameFeedback(null);
    const cleanedName = fullNameInput.trim();
    if (!cleanedName) {
      setNameFeedback('Please enter a display name.');
      return;
    }

    setSavingName(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const { error: authErr } = await supabase.auth.updateUser({
        data: { full_name: cleanedName },
      });

      if (authErr) {
        setNameFeedback(authErr.message);
        return;
      }

      if (user) {
        await supabase.from('profiles').update({ full_name: cleanedName }).eq('id', user.id);
        setProfile((prev) => (prev ? { ...prev, full_name: cleanedName } : prev));
      }

      setNameFeedback('Name updated successfully.');
    } catch {
      setNameFeedback('Could not update your name.');
    } finally {
      setSavingName(false);
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!oldPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }

    if (!newPassword) {
      setPasswordError('Please enter a new password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirm new password do not match.');
      return;
    }

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }

    if (newPassword === oldPassword) {
      setPasswordError('New password must be different from your old password.');
      return;
    }

    setSavingPassword(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const userEmail = user?.email || profile?.email;
      if (!userEmail) {
        setPasswordError('Could not determine your account email.');
        return;
      }

      // 1. Verify old password before allowing any change
      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: oldPassword,
      });

      if (verifyErr) {
        setPasswordError('Wrong password — your old password is incorrect.');
        return;
      }

      // 2. Replace password in Supabase Auth database so only the new password works
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        setPasswordError(updateErr.message);
        return;
      }

      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(
        'Password saved to your account. You can now log in only with your new password—your old password will no longer work.'
      );
    } catch {
      setPasswordError('Could not update your password.');
    } finally {
      setSavingPassword(false);
    }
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

  const isDark = theme === 'dark';
  const displayName = profile?.full_name || profile?.email?.split('@')[0] || 'Client';

  // Muted, low-glare daylight surfaces with high-contrast deep emerald text
  const surfaceCanvas = isDark ? 'bg-slate-950 text-slate-100' : 'bg-[#d8d4cc] text-[#18181b]';
  const surfaceHeader = isDark
    ? 'border-slate-800 bg-slate-900/85'
    : 'border-[#c4beb2] bg-[#dedad1]/95';
  const surfaceCard = isDark
    ? 'bg-slate-900/75 border-slate-800'
    : 'bg-[#e5e1d8] border-[#c7c1b5]';
  const surfaceSubtle = isDark
    ? 'bg-slate-950/75 border-slate-800'
    : 'bg-[#d2cdc2] border-[#beb7aa]';
  const surfaceInput = isDark
    ? 'bg-slate-900 border-slate-700 text-white placeholder-slate-500'
    : 'bg-[#dedad1] border-[#b7b0a2] text-[#18181b] placeholder-[#52525b]';
  const textMuted = isDark ? 'text-slate-400' : 'text-[#3f3f46]';
  const textAccent = isDark ? 'text-emerald-400' : 'text-[#065f46]';
  const textAccentStrong = isDark ? 'text-emerald-300' : 'text-[#064e3b]';
  const buttonSecondary = isDark
    ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
    : 'bg-[#cfc9bd] hover:bg-[#c3bdb0] text-[#18181b] border-[#b7b0a2]';

  return (
    <div className={`min-h-screen overflow-x-hidden transition-colors ${surfaceCanvas}`}>
      {/* Top Navbar */}
      <header className={`border-b backdrop-blur sticky top-0 z-20 ${surfaceHeader}`}>
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 font-bold text-base sm:text-lg min-w-0">
            <ShieldCheck className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${textAccent}`} />
            <span className="truncate">Social Vault</span>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${surfaceSubtle}`}>
              Client Area
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className={`flex items-center gap-1.5 sm:gap-2 border px-2.5 sm:px-3.5 py-1.5 rounded-xl ${surfaceSubtle}`}>
              <Wallet className={`w-4 h-4 shrink-0 ${textAccent}`} />
              <span className={`text-xs hidden sm:inline ${textMuted}`}>Balance:</span>
              <span className={`text-xs sm:text-sm font-bold whitespace-nowrap ${textAccentStrong}`}>
                {walletBalance.toLocaleString()} XAF
              </span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className={`p-2 rounded-xl border transition cursor-pointer shrink-0 ${buttonSecondary}`}
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Welcoming Banner */}
        <section
          className={`rounded-2xl border p-5 sm:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-5 ${
            isDark
              ? 'bg-gradient-to-r from-emerald-500/15 via-slate-900 to-slate-900 border-emerald-500/25'
              : 'bg-gradient-to-r from-[#065f46]/15 via-[#e5e1d8] to-[#dcd7cd] border-[#c4beb2]'
          }`}
        >
          <div className="min-w-0">
            <div className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider mb-1.5 ${textAccent}`}>
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Welcome back</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold break-words">
              Welcome, {displayName}!
            </h1>
            <p className={`text-xs sm:text-base mt-1.5 max-w-2xl leading-relaxed ${textMuted}`}>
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
              className={`inline-flex items-center justify-center gap-2 border font-medium px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${buttonSecondary}`}
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${verifyingTopup ? 'animate-spin' : ''}`} />
              <span>Verify Payment</span>
            </button>
            <button
              type="button"
              onClick={() => setSupportModalOpen(true)}
              className={`inline-flex items-center justify-center gap-2 border font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${buttonSecondary} ${textAccentStrong}`}
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>24/7 Support</span>
            </button>
          </div>
        </section>

        {/* Alerts */}
        {bannerError && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-300 text-xs sm:text-sm flex items-start sm:items-center justify-between gap-3 font-medium">
            <span className="break-words">{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className="hover:opacity-80 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {bannerSuccess && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-[#064e3b] dark:text-emerald-300 text-xs sm:text-sm flex items-start sm:items-center justify-between gap-3 font-medium">
            <span className="flex items-start sm:items-center gap-2 break-words">
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${textAccent}`} />
              <span>{bannerSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setBannerSuccess(null)}
              className="hover:opacity-80 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className={`flex items-center gap-2 overflow-x-auto pb-2 border-b ${isDark ? 'border-slate-800' : 'border-[#c4beb2]'}`}>
          {(
            [
              { id: 'store', label: 'Buy Accounts', icon: ShoppingBag },
              { id: 'library', label: `My Library (${library.length})`, icon: BookOpen },
              { id: 'transactions', label: 'Transactions', icon: History },
              { id: 'settings', label: 'Settings', icon: Settings },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer shrink-0 border ${
                activeTab === id
                  ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                  : buttonSecondary
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: STORE */}
        {activeTab === 'store' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-5 sm:space-y-6 min-w-0">
              {/* Step 1: Select Social Media Platform */}
              <div className={`rounded-2xl border p-4 sm:p-6 ${surfaceCard}`}>
                <h2 className="text-sm sm:text-base font-bold mb-1">
                  1. Choose Social Media Platform
                </h2>
                <p className={`text-xs mb-4 ${textMuted}`}>
                  Select the platform you want an account for.
                </p>

                {platforms.length === 0 ? (
                  <p className={`text-sm py-6 text-center ${textMuted}`}>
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
                              ? 'bg-emerald-500/18 border-[#065f46] dark:border-emerald-500'
                              : surfaceSubtle
                          }`}
                        >
                          <div className="font-semibold text-sm break-words">{platform.name}</div>
                          {platform.description && (
                            <div className={`text-xs mt-1 line-clamp-2 break-words ${textMuted}`}>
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
              <div className={`rounded-2xl border p-4 sm:p-6 ${surfaceCard}`}>
                <h2 className="text-sm sm:text-base font-bold mb-1">
                  2. Select Account Age
                </h2>
                <p className={`text-xs mb-4 ${textMuted}`}>
                  Choose how old you want the {selectedPlatform?.name || 'selected'} account to be.
                </p>

                {tiersForPlatform.length === 0 ? (
                  <p className={`text-sm py-6 text-center ${textMuted}`}>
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
                              ? 'bg-emerald-500/18 border-[#065f46] dark:border-emerald-500'
                              : surfaceSubtle
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-bold text-sm break-words">{tier.label}</span>
                            <span className={`text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 ${textAccentStrong}`}>
                              {Number(tier.price_xaf).toLocaleString()} XAF
                            </span>
                          </div>
                          {tier.description && (
                            <p className={`text-xs mt-1 break-words ${textMuted}`}>
                              {tier.description}
                            </p>
                          )}
                          <div className="mt-2.5 text-xs">
                            {count > 0 ? (
                              <span className={`font-semibold ${textAccentStrong}`}>
                                {count} available
                              </span>
                            ) : (
                              <span className="text-red-700 dark:text-red-400 font-semibold">0 in stock</span>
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
            <aside className={`rounded-2xl border p-4 sm:p-6 lg:sticky lg:top-24 space-y-4 sm:space-y-5 min-w-0 ${surfaceCard}`}>
              <h2 className="text-base font-bold">Order Summary</h2>

              <div className={`space-y-2.5 sm:space-y-3 text-xs sm:text-sm border-b pb-4 ${isDark ? 'border-slate-800' : 'border-[#c7c1b5]'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className={textMuted}>Platform</span>
                  <span className="font-semibold text-right break-words">
                    {selectedPlatform?.name || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={textMuted}>Account Age</span>
                  <span className="font-semibold text-right break-words">
                    {selectedTier?.label || '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={textMuted}>Availability</span>
                  <span
                    className={
                      selectedTierStock > 0
                        ? `font-semibold whitespace-nowrap ${textAccentStrong}`
                        : 'text-red-700 dark:text-red-400 font-semibold whitespace-nowrap'
                    }
                  >
                    {selectedTier ? `${selectedTierStock} in stock` : '0 in stock'}
                  </span>
                </div>
                <div className={`flex items-center justify-between gap-2 pt-2 border-t text-sm sm:text-base ${isDark ? 'border-slate-800/80' : 'border-[#c7c1b5]'}`}>
                  <span className="font-semibold">Total</span>
                  <span className={`font-extrabold whitespace-nowrap ${textAccentStrong}`}>
                    {selectedTier ? `${tierPrice.toLocaleString()} XAF` : '0 XAF'}
                  </span>
                </div>
              </div>

              <div className={`rounded-xl border p-3 sm:p-3.5 flex items-center justify-between gap-2 text-xs ${surfaceSubtle}`}>
                <span className={textMuted}>Your Wallet Balance</span>
                <span className="font-bold whitespace-nowrap">
                  {walletBalance.toLocaleString()} XAF
                </span>
              </div>

              {selectedTier && isOutOfStock ? (
                <div className="w-full py-2.5 px-3 rounded-xl bg-red-500/15 border border-red-500/35 text-red-700 dark:text-red-300 font-semibold text-xs text-center flex items-center justify-center gap-1.5">
                  <PackageX className="w-4 h-4 shrink-0" />
                  <span>Out of stock — Cannot purchase even with wallet funds</span>
                </div>
              ) : (
                hasInsufficientBalance && (
                  <button
                    type="button"
                    onClick={() => setTopupModalOpen(true)}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-600/40 text-amber-900 dark:text-amber-300 font-semibold text-xs transition cursor-pointer"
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

              <p className={`text-[11px] leading-relaxed ${textMuted}`}>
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
              <h2 className="text-base sm:text-lg font-bold">My Purchased Accounts Library</h2>
              <p className={`text-xs ${textMuted}`}>
                All accounts you have purchased are stored here exclusively for you.
              </p>
            </div>

            {library.length === 0 ? (
              <div className={`rounded-2xl border p-8 sm:p-10 text-center space-y-3 ${surfaceCard}`}>
                <BookOpen className={`w-8 h-8 mx-auto ${textMuted}`} />
                <p className="text-sm font-medium">Your library is empty</p>
                <p className={`text-xs ${textMuted}`}>
                  Purchase an account from the store tab and your login details will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {library.map((item) => (
                  <div key={item.id} className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${surfaceCard}`}>
                    <div className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${isDark ? 'border-slate-800' : 'border-[#c7c1b5]'}`}>
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-bold text-sm sm:text-base break-words">
                          {item.platforms?.name || 'Social Account'}
                        </span>
                        <span className={`text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/18 border border-[#065f46]/35 dark:border-emerald-500/30 font-semibold ${textAccentStrong}`}>
                          {item.age_tiers?.label || 'Aged'}
                        </span>
                      </div>
                      <span className={`text-xs shrink-0 ${textMuted}`}>
                        {item.purchased_at
                          ? new Date(item.purchased_at).toLocaleDateString()
                          : ''}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {Object.entries(item.credentials || {}).map(([key, val]) => (
                        <div
                          key={key}
                          className={`flex items-center justify-between gap-2 border px-3 py-2 rounded-xl text-xs ${surfaceSubtle}`}
                        >
                          <div className="min-w-0">
                            <span className={`capitalize mr-2 ${textMuted}`}>{key}:</span>
                            <span className="font-mono break-all">{String(val)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyValue(`${item.id}-${key}`, String(val))}
                            className={`p-1.5 rounded-lg border shrink-0 cursor-pointer ${buttonSecondary}`}
                            title={`Copy ${key}`}
                          >
                            {copiedField === `${item.id}-${key}` ? (
                              <Check className={`w-3.5 h-3.5 ${textAccentStrong}`} />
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
          <div className={`rounded-2xl border overflow-hidden ${surfaceCard}`}>
            <div className={`p-4 sm:p-5 border-b ${isDark ? 'border-slate-800' : 'border-[#c7c1b5]'}`}>
              <h2 className="text-sm sm:text-base font-bold">Wallet & Purchase History</h2>
            </div>
            {transactions.length === 0 ? (
              <div className={`p-8 text-center text-sm ${textMuted}`}>No transactions yet.</div>
            ) : (
              <div className={`divide-y ${isDark ? 'divide-slate-800/80' : 'divide-[#c7c1b5]'}`}>
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 text-xs sm:text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold capitalize">
                        {tx.type === 'topup' ? 'Wallet Top-up (Fapshi)' : 'Account Purchase'}
                      </div>
                      <div className={`text-xs ${textMuted}`}>
                        {new Date(tx.created_at).toLocaleString()}
                      </div>
                    </div>
                    <div className="sm:text-right shrink-0">
                      <div className={`font-bold ${tx.type === 'topup' ? textAccentStrong : ''}`}>
                        {tx.type === 'topup' ? '+' : '-'}
                        {Number(tx.amount_xaf).toLocaleString()} XAF
                      </div>
                      <div
                        className={`text-xs capitalize font-semibold ${
                          tx.status === 'successful'
                            ? textAccentStrong
                            : tx.status === 'failed'
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-amber-800 dark:text-amber-400'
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

        {/* TAB 4: SETTINGS */}
        {activeTab === 'settings' && (
          <div className={`rounded-2xl border p-4 sm:p-6 space-y-6 ${surfaceCard}`}>
            <div>
              <h2 className="text-lg sm:text-xl font-bold">Account Settings</h2>
              <p className={`text-xs sm:text-sm ${textMuted}`}>
                Update your name, change your password using your old password or a daily email code, and choose your theme.
              </p>
            </div>

            {/* Theme Switcher */}
            <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-4 ${surfaceSubtle}`}>
              <div>
                <h3 className="text-sm font-semibold">Dashboard Theme</h3>
                <p className={`text-xs ${textMuted}`}>
                  Switch between Dark Mode and comfortable Light Mode.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleThemeChange('dark')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    theme === 'dark'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                      : buttonSecondary
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Dark Mode</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleThemeChange('light')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer border ${
                    theme === 'light'
                      ? 'bg-emerald-500 text-slate-950 border-emerald-500'
                      : buttonSecondary
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  <span>Light Mode</span>
                </button>
              </div>
            </div>

            {/* Change Display Name */}
            <form onSubmit={handleNameSave} className={`rounded-xl border p-4 space-y-3 ${surfaceSubtle}`}>
              <div className="flex items-center gap-2">
                <User className={`w-4 h-4 ${textAccentStrong}`} />
                <h3 className="text-sm font-semibold">Change Name</h3>
              </div>

              <input
                type="text"
                required
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="Enter your name"
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
              />

              {nameFeedback && (
                <p className={`text-xs font-semibold ${textAccentStrong}`}>
                  {nameFeedback}
                </p>
              )}

              <button
                type="submit"
                disabled={savingName}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {savingName && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{savingName ? 'Saving...' : 'Save Name'}</span>
              </button>
            </form>

            {/* Change Password (Old Password + New Password + Confirm) or Forgot Password (Email Code) */}
            <form onSubmit={handlePasswordUpdate} className={`rounded-xl border p-4 space-y-3 ${surfaceSubtle}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className={`w-4 h-4 ${textAccentStrong}`} />
                  <h3 className="text-sm font-semibold">Change Password</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setForgotModalOpen(true)}
                  className={`text-xs font-bold hover:underline cursor-pointer ${textAccentStrong}`}
                >
                  Forgot Password? (Send Email Code)
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Old Password</label>
                <div className="relative">
                  <input
                    type={showOldPassword ? 'text' : 'password'}
                    required
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="Enter your current password"
                    className={`w-full pl-3.5 pr-11 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPassword((prev) => !prev)}
                    aria-label={showOldPassword ? 'Hide old password' : 'Show old password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted} hover:opacity-80`}
                  >
                    {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">New Password</label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className={`w-full pl-3.5 pr-11 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted} hover:opacity-80`}
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Confirm New Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className={`w-full pl-3.5 pr-11 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted} hover:opacity-80`}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {passwordError && (
                <p className="text-xs font-semibold text-red-700 dark:text-red-400">{passwordError}</p>
              )}
              {passwordSuccess && (
                <p className={`text-xs font-semibold ${textAccentStrong}`}>
                  {passwordSuccess}
                </p>
              )}

              <button
                type="submit"
                disabled={savingPassword}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{savingPassword ? 'Verifying & Updating...' : 'Confirm Password Change'}</span>
              </button>
            </form>
          </div>
        )}
      </main>

      <ForgotPasswordModal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        defaultEmail={profile?.email || ''}
      />

      {/* 24/7 SUPPORT CONFIRMATION POP-UP */}
      {supportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 my-auto text-slate-100">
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
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4 sm:space-y-5 my-auto text-slate-100">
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
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-emerald-500/40 p-5 sm:p-6 space-y-4 my-auto text-slate-100">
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