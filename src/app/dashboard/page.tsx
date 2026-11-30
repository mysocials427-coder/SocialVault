'use client';

import { useEffect, useState, useCallback, Suspense, useMemo } from 'react';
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
  UserCircle2,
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
  Bell,
  HelpCircle,
  Compass,
  FileText,
  ChevronRight,
  Send,
  Mail,
} from 'lucide-react';

// Replace with your Social Vault WhatsApp number (country code + number, no '+' or spaces)
const SUPPORT_WHATSAPP_NUMBER = '237673275906';

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  wallet_balance: number;
  notifications_enabled?: boolean | null;
}

interface Platform {
  id: string;
  name: string;
  description?: string | null;
  is_active: boolean;
  created_at?: string | null;
}

interface AgeTier {
  id: string;
  platform_id: string;
  label: string;
  price_xaf: number;
  description: string | null;
  created_at?: string | null;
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

interface AdminBroadcastNotification {
  id: string;
  title: string;
  message: string;
  category?: 'promotion' | 'restock' | 'platform' | 'system';
  created_at: string;
}

interface FeedNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  timestamp: number;
  kind: 'deposit' | 'purchase' | 'stock' | 'platform' | 'promotion' | 'account';
}

interface PurchasePopupData {
  account_id: string;
  platform: string;
  tier: string;
  credentials: Record<string, string>;
}

type ProfileSection =
  | 'menu'
  | 'manage-profile'
  | 'password-security'
  | 'notifications'
  | 'history'
  | 'terms'
  | 'help-center'
  | 'how-it-works';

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
  const [broadcasts, setBroadcasts] = useState<AdminBroadcastNotification[]>([]);

  const [selectedPlatformId, setSelectedPlatformId] = useState<string>('');
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'store' | 'library' | 'profile'>('store');
  const [profileSection, setProfileSection] = useState<ProfileSection>('menu');

  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [verifyingTopup, setVerifyingTopup] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Notification bell dropdown & toggle state
  const [bellOpen, setBellOpen] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [lastSeenBellAt, setLastSeenBellAt] = useState<number>(0);

  // Top-up modal state
  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState<string>('2000');
  const [initiatingTopup, setInitiatingTopup] = useState(false);

  // 24/7 WhatsApp support modal state
  const [supportModalOpen, setSupportModalOpen] = useState(false);

  // Credential pop-up modal state
  const [purchasePopup, setPurchasePopup] = useState<PurchasePopupData | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Theme + Manage Profile (Name & Email)
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [fullNameInput, setFullNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [savingProfileInfo, setSavingProfileInfo] = useState(false);
  const [profileInfoFeedback, setProfileInfoFeedback] = useState<string | null>(null);
  const [profileInfoError, setProfileInfoError] = useState<string | null>(null);

  // Password & Security state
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

  // Help Center support chat state
  const [supportSubject, setSupportSubject] = useState('');
  const [supportMessage, setSupportMessage] = useState('');
  const [sendingSupport, setSendingSupport] = useState(false);
  const [supportFeedback, setSupportFeedback] = useState<string | null>(null);
  const [supportError, setSupportError] = useState<string | null>(null);

  const applyTheme = useCallback((nextTheme: 'dark' | 'light') => {
    const root = document.documentElement;
    if (nextTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, []);

  useEffect(() => {
    const savedTheme = localStorage.getItem('socialvault_theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      setTheme(savedTheme);
      applyTheme(savedTheme);
    } else {
      applyTheme('dark');
    }

    const savedNotifPref = localStorage.getItem('socialvault_notifications_enabled');
    if (savedNotifPref !== null) {
      setNotificationsEnabled(savedNotifPref === 'true');
    }

    const savedSeen = Number(localStorage.getItem('socialvault_bell_seen_at') || '0');
    if (Number.isFinite(savedSeen)) {
      setLastSeenBellAt(savedSeen);
    }
  }, [applyTheme]);

  const handleThemeChange = (nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme);
    localStorage.setItem('socialvault_theme', nextTheme);
    applyTheme(nextTheme);
  };

  const handleToggleNotifications = async () => {
    const next = !notificationsEnabled;
    setNotificationsEnabled(next);
    localStorage.setItem('socialvault_notifications_enabled', String(next));

    if (profile?.id) {
      await supabase
        .from('profiles')
        .update({ notifications_enabled: next })
        .eq('id', profile.id);
    }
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
      { data: broadcastsData },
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
        .limit(30),
      supabase
        .from('admin_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (profileData) {
      const normalizedProfile: Profile = {
        ...profileData,
        email: user.email || profileData.email,
        wallet_balance: Number(profileData.wallet_balance || 0),
      };
      setProfile(normalizedProfile);
      setFullNameInput(
        normalizedProfile.full_name ||
          (user.user_metadata?.full_name as string | undefined) ||
          ''
      );
      setEmailInput(user.email || normalizedProfile.email || '');
      if (typeof normalizedProfile.notifications_enabled === 'boolean') {
        setNotificationsEnabled(normalizedProfile.notifications_enabled);
      }
    }

    const activePlatforms = (platformsData || []) as Platform[];
    setPlatforms(activePlatforms);

    const allTiers = (tiersData || []) as AgeTier[];
    setAgeTiers(allTiers);

    const countMap: Record<string, number> = {};
    for (const row of (countsData || []) as { age_tier_id: string; available_count: number }[]) {
      const nextCount = Math.max(0, Number(row.available_count || 0));
      countMap[row.age_tier_id] = nextCount;

      const prevStockKey = `socialvault_prev_stock_${row.age_tier_id}`;
      const prevRaw = localStorage.getItem(prevStockKey);
      if (prevRaw !== null && Number(prevRaw) <= 0 && nextCount > 0) {
        const restockKey = `socialvault_restock_alert_${row.age_tier_id}_${nextCount}`;
        if (!localStorage.getItem(restockKey)) {
          localStorage.setItem(restockKey, new Date().toISOString());
        }
      }
      localStorage.setItem(prevStockKey, String(nextCount));
    }
    setStockCounts(countMap);

    setLibrary((libraryData || []) as unknown as PurchasedAccount[]);
    setTransactions((txData || []) as TransactionItem[]);
    setBroadcasts((broadcastsData || []) as AdminBroadcastNotification[]);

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

  const allNotifications = useMemo<FeedNotification[]>(() => {
    const items: FeedNotification[] = [];

    for (const tx of transactions) {
      const ts = new Date(tx.created_at).getTime() || Date.now();
      if (tx.type === 'topup') {
        items.push({
          id: `tx-${tx.id}`,
          title: tx.status === 'successful' ? 'Deposit / Top-Up Confirmed' : `Deposit ${tx.status}`,
          detail: `${Number(tx.amount_xaf).toLocaleString()} XAF via Fapshi`,
          time: new Date(tx.created_at).toLocaleString(),
          timestamp: ts,
          kind: 'deposit',
        });
      } else {
        items.push({
          id: `tx-${tx.id}`,
          title: 'Account Purchase Completed',
          detail: `${Number(tx.amount_xaf).toLocaleString()} XAF deducted — saved in My Library`,
          time: new Date(tx.created_at).toLocaleString(),
          timestamp: ts,
          kind: 'purchase',
        });
      }
    }

    for (const p of platforms) {
      const matchingTiers = ageTiers.filter((t) => t.platform_id === p.id);
      const agesSummary =
        matchingTiers.length > 0
          ? matchingTiers
              .map(
                (t) =>
                  `${t.label} (${Number(t.price_xaf).toLocaleString()} XAF, ${Math.max(
                    0,
                    Number(stockCounts[t.id] ?? 0)
                  )} left)`
              )
              .join(' • ')
          : 'No age tiers added yet';

      const createdTs = p.created_at ? new Date(p.created_at).getTime() : Date.now();
      items.push({
        id: `platform-${p.id}`,
        title: `Platform Available: ${p.name}`,
        detail: agesSummary,
        time: p.created_at ? new Date(p.created_at).toLocaleString() : 'Active catalog',
        timestamp: createdTs,
        kind: 'platform',
      });
    }

    for (const tier of ageTiers) {
      const count = Math.max(0, Number(stockCounts[tier.id] ?? 0));
      const platName = platforms.find((p) => p.id === tier.platform_id)?.name || 'Platform';
      if (count > 0) {
        const tierTs = tier.created_at ? new Date(tier.created_at).getTime() : Date.now();
        items.push({
          id: `stock-${tier.id}`,
          title: `In Stock: ${platName} — ${tier.label}`,
          detail: `${count} account(s) available at ${Number(tier.price_xaf).toLocaleString()} XAF`,
          time: tier.created_at ? new Date(tier.created_at).toLocaleString() : 'Live stock',
          timestamp: tierTs,
          kind: 'stock',
        });
      }
    }

    for (const b of broadcasts) {
      const ts = new Date(b.created_at).getTime() || Date.now();
      items.push({
        id: `broadcast-${b.id}`,
        title: b.title || 'Promotion & Update',
        detail: b.message,
        time: new Date(b.created_at).toLocaleString(),
        timestamp: ts,
        kind: 'promotion',
      });
    }

    try {
      const localActivity = JSON.parse(
        localStorage.getItem('socialvault_account_activity') || '[]'
      ) as { id: string; title: string; detail: string; timestamp: number }[];
      for (const act of localActivity) {
        items.push({
          id: act.id,
          title: act.title,
          detail: act.detail,
          time: new Date(act.timestamp).toLocaleString(),
          timestamp: act.timestamp,
          kind: 'account',
        });
      }
    } catch {
      // ignore storage parse error
    }

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions, platforms, ageTiers, stockCounts, broadcasts]);

  const recordAccountActivity = (title: string, detail: string) => {
    try {
      const prev = JSON.parse(
        localStorage.getItem('socialvault_account_activity') || '[]'
      ) as { id: string; title: string; detail: string; timestamp: number }[];
      const next = [
        {
          id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title,
          detail,
          timestamp: Date.now(),
        },
        ...prev,
      ].slice(0, 50);
      localStorage.setItem('socialvault_account_activity', JSON.stringify(next));
    } catch {
      // ignore storage error
    }
  };

  const unreadBellCount = notificationsEnabled
    ? allNotifications.filter((n) => n.timestamp > lastSeenBellAt).length
    : 0;

  const handleOpenBell = () => {
    const nextOpen = !bellOpen;
    setBellOpen(nextOpen);
    if (nextOpen) {
      const now = Date.now();
      setLastSeenBellAt(now);
      localStorage.setItem('socialvault_bell_seen_at', String(now));
    }
  };

  const handleProceedToWhatsAppSupport = () => {
    const cleanPhone = SUPPORT_WHATSAPP_NUMBER.replace(/\D/g, '');
    const clientIdentifier = profile?.email ? ` (${profile.email})` : '';
    const message = encodeURIComponent(
      `Hello Social Vault Support${clientIdentifier}, I need assistance with an account login or technical issue.`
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

  const handleProfileInfoSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileInfoFeedback(null);
    setProfileInfoError(null);

    const cleanedName = fullNameInput.trim();
    const cleanedEmail = emailInput.trim().toLowerCase();

    if (!cleanedName) {
      setProfileInfoError('Please enter your name.');
      return;
    }

    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setProfileInfoError('Please enter a valid email address.');
      return;
    }

    setSavingProfileInfo(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      const currentEmail = (user?.email || profile?.email || '').toLowerCase();
      const emailChanged = Boolean(cleanedEmail && cleanedEmail !== currentEmail);

      const updatePayload: { full_name?: string; email?: string; data?: { full_name: string } } = {
        data: { full_name: cleanedName },
      };
      if (emailChanged) {
        updatePayload.email = cleanedEmail;
      }

      const { error: authErr } = await supabase.auth.updateUser(updatePayload);
      if (authErr) {
        setProfileInfoError(authErr.message);
        return;
      }

      if (user) {
        const profileUpdate: { full_name: string; email?: string } = { full_name: cleanedName };
        if (!emailChanged) {
          profileUpdate.email = cleanedEmail;
        }
        await supabase.from('profiles').update(profileUpdate).eq('id', user.id);
      }

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              full_name: cleanedName,
              email: !emailChanged ? cleanedEmail : prev.email,
            }
          : prev
      );

      if (emailChanged) {
        recordAccountActivity(
          'Profile Modified',
          `Name updated to "${cleanedName}" and email change requested to ${cleanedEmail}.`
        );
        setProfileInfoFeedback(
          `Name saved. Check ${cleanedEmail} to confirm your new email—once confirmed, sign in with ${cleanedEmail} instead of ${currentEmail}.`
        );
      } else {
        recordAccountActivity('Profile Modified', `Display name updated to "${cleanedName}".`);
        setProfileInfoFeedback('Profile updated successfully.');
      }
    } catch {
      setProfileInfoError('Could not update your profile.');
    } finally {
      setSavingProfileInfo(false);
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

      const { error: verifyErr } = await supabase.auth.signInWithPassword({
        email: userEmail,
        password: oldPassword,
      });

      if (verifyErr) {
        setPasswordError('Wrong password — your current password is incorrect.');
        return;
      }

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
      recordAccountActivity(
        'Password Changed',
        'Your account password was updated. Only the new password is active.'
      );
      setPasswordSuccess(
        'Password updated. You must now sign in with your new password—your old password will no longer work.'
      );
    } catch {
      setPasswordError('Could not update your password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupportFeedback(null);
    setSupportError(null);

    const cleanedSubject = supportSubject.trim() || 'Client Support Request';
    const cleanedMessage = supportMessage.trim();

    if (!cleanedMessage) {
      setSupportError('Please write your message before sending.');
      return;
    }

    setSendingSupport(true);
    try {
      const res = await fetch('/api/support/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: cleanedSubject,
          message: cleanedMessage,
          clientEmail: profile?.email || '',
          clientName: profile?.full_name || '',
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSupportError(data?.message || 'Could not send message to admin.');
        return;
      }

      setSupportSubject('');
      setSupportMessage('');
      recordAccountActivity('Support Message Sent', `Sent "${cleanedSubject}" to Social Vault support.`);
      setSupportFeedback('Your message has been sent to the admin email.');
    } catch {
      setSupportError('Network error while sending support message.');
    } finally {
      setSendingSupport(false);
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
      {/* Top Navbar with Wallet + Notification Bell + Logout */}
      <header className={`border-b backdrop-blur sticky top-0 z-20 ${surfaceHeader}`}>
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 font-bold text-base sm:text-lg min-w-0">
            <ShieldCheck className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${textAccent}`} />
            <span className="truncate">Social Vault</span>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${surfaceSubtle}`}>
              Client Area
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <div className={`flex items-center gap-1.5 sm:gap-2 border px-2.5 sm:px-3.5 py-1.5 rounded-xl ${surfaceSubtle}`}>
              <Wallet className={`w-4 h-4 shrink-0 ${textAccent}`} />
              <span className={`text-xs hidden sm:inline ${textMuted}`}>Balance:</span>
              <span className={`text-xs sm:text-sm font-bold whitespace-nowrap ${textAccentStrong}`}>
                {walletBalance.toLocaleString()} XAF
              </span>
            </div>

            {/* Notification Bell */}
            <button
              type="button"
              onClick={handleOpenBell}
              aria-label="Notifications"
              className={`relative p-2 rounded-xl border transition cursor-pointer shrink-0 ${buttonSecondary}`}
            >
              <Bell className="w-4 h-4" />
              {unreadBellCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                  {unreadBellCount > 9 ? '9+' : unreadBellCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              aria-label="Sign Out"
              className={`p-2 rounded-xl border transition cursor-pointer shrink-0 ${buttonSecondary}`}
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Bell Popover */}
            {bellOpen && (
              <div
                className={`absolute right-0 top-12 w-80 sm:w-96 max-h-[75vh] overflow-y-auto rounded-2xl border p-4 shadow-xl z-40 space-y-3 ${
                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-[#e5e1d8] border-[#b7b0a2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Latest Updates</span>
                  <button
                    type="button"
                    onClick={() => setBellOpen(false)}
                    className="p-1 rounded-lg hover:opacity-75 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {!notificationsEnabled ? (
                  <p className={`text-xs py-4 text-center ${textMuted}`}>
                    Notifications are currently turned off. Enable them under Profile &gt; Notifications.
                  </p>
                ) : allNotifications.length === 0 ? (
                  <p className={`text-xs py-4 text-center ${textMuted}`}>No updates yet.</p>
                ) : (
                  <div className="space-y-2">
                    {allNotifications.slice(0, 12).map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-xl border p-3 text-xs space-y-1 ${surfaceSubtle}`}
                      >
                        <div className={`font-bold ${textAccentStrong}`}>{n.title}</div>
                        <div className="break-words">{n.detail}</div>
                        <div className={`text-[11px] ${textMuted}`}>{n.time}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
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

        {/* Primary Tabs: Responsive Rounded Square Tiles on Mobile, Inline Bar on Desktop */}
        <div
          className={`grid grid-cols-3 gap-2.5 sm:flex sm:items-center sm:gap-2 pb-3 border-b ${
            isDark ? 'border-slate-800' : 'border-[#c4beb2]'
          }`}
        >
          {(
            [
              {
                id: 'store',
                label: 'Buy Accounts',
                shortLabel: 'Buy',
                icon: ShoppingBag,
                badge: null,
              },
              {
                id: 'library',
                label: `My Library (${library.length})`,
                shortLabel: 'Library',
                icon: BookOpen,
                badge: library.length,
              },
              {
                id: 'profile',
                label: 'Profile',
                shortLabel: 'Profile',
                icon: UserCircle2,
                badge: null,
              },
            ] as const
          ).map(({ id, label, shortLabel, icon: Icon, badge }) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id === 'profile') setProfileSection('menu');
                }}
                className={`relative flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 p-3 sm:px-4 sm:py-2.5 rounded-2xl sm:rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer border min-h-[72px] sm:min-h-0 text-center ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-sm'
                    : buttonSecondary
                }`}
              >
                {badge !== null && (
                  <span
                    className={`sm:hidden absolute top-1.5 right-1.5 min-w-4 h-4 px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                      isSelected
                        ? 'bg-slate-950 text-emerald-400'
                        : 'bg-emerald-500/20 text-emerald-400'
                    }`}
                  >
                    {badge}
                  </span>
                )}
                <Icon className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden leading-tight">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: STORE */}
        {activeTab === 'store' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
            <div className="lg:col-span-2 space-y-5 sm:space-y-6 min-w-0">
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
                            <span
                              className={`text-xs sm:text-sm font-extrabold whitespace-nowrap shrink-0 ${textAccentStrong}`}
                            >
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
                              <span className="text-red-700 dark:text-red-400 font-semibold">
                                0 in stock
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <aside
              className={`rounded-2xl border p-4 sm:p-6 lg:sticky lg:top-24 space-y-4 sm:space-y-5 min-w-0 ${surfaceCard}`}
            >
              <h2 className="text-base font-bold">Order Summary</h2>

              <div
                className={`space-y-2.5 sm:space-y-3 text-xs sm:text-sm border-b pb-4 ${
                  isDark ? 'border-slate-800' : 'border-[#c7c1b5]'
                }`}
              >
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
                <div
                  className={`flex items-center justify-between gap-2 pt-2 border-t text-sm sm:text-base ${
                    isDark ? 'border-slate-800/80' : 'border-[#c7c1b5]'
                  }`}
                >
                  <span className="font-semibold">Total</span>
                  <span className={`font-extrabold whitespace-nowrap ${textAccentStrong}`}>
                    {selectedTier ? `${tierPrice.toLocaleString()} XAF` : '0 XAF'}
                  </span>
                </div>
              </div>

              <div
                className={`rounded-xl border p-3 sm:p-3.5 flex items-center justify-between gap-2 text-xs ${surfaceSubtle}`}
              >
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
                  <div
                    key={item.id}
                    className={`rounded-2xl border p-4 sm:p-5 space-y-3 min-w-0 ${surfaceCard}`}
                  >
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 border-b pb-3 ${
                        isDark ? 'border-slate-800' : 'border-[#c7c1b5]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-bold text-sm sm:text-base break-words">
                          {item.platforms?.name || 'Social Account'}
                        </span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/18 border border-[#065f46]/35 dark:border-emerald-500/30 font-semibold ${textAccentStrong}`}
                        >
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

        {/* TAB 3: PROFILE HUB */}
        {activeTab === 'profile' && (
          <div className="max-w-3xl mx-auto space-y-5">
            {profileSection !== 'menu' && (
              <button
                type="button"
                onClick={() => setProfileSection('menu')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${buttonSecondary}`}
              >
                <span>&larr; Back to Profile</span>
              </button>
            )}

            {profileSection === 'menu' && (
              <div className="space-y-5">
                <div
                  className={`rounded-2xl border p-4 sm:p-5 flex items-center gap-4 ${surfaceCard}`}
                >
                  <div
                    className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${surfaceSubtle}`}
                  >
                    <User className={`w-7 h-7 ${textAccentStrong}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-lg sm:text-xl font-extrabold truncate">{displayName}</h2>
                    <p className={`text-xs sm:text-sm truncate ${textMuted}`}>{profile?.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleThemeChange('dark')}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        isDark ? 'bg-emerald-500 text-slate-950 border-emerald-500' : buttonSecondary
                      }`}
                      title="Dark Mode"
                    >
                      <Moon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeChange('light')}
                      className={`p-2 rounded-xl border cursor-pointer ${
                        !isDark ? 'bg-emerald-500 text-slate-950 border-emerald-500' : buttonSecondary
                      }`}
                      title="Light Mode"
                    >
                      <Sun className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className={`text-xs font-bold uppercase tracking-wider px-1 ${textMuted}`}>
                    Account
                  </h3>
                  <div
                    className={`rounded-2xl border overflow-hidden divide-y ${surfaceCard} ${
                      isDark ? 'divide-slate-800' : 'divide-[#c7c1b5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setProfileSection('manage-profile')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <User className="w-4 h-4 shrink-0" />
                        <span>Manage Profile</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSection('password-security')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <KeyRound className="w-4 h-4 shrink-0" />
                        <span>Password &amp; Security</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSection('notifications')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <Bell className="w-4 h-4 shrink-0" />
                        <span>Notifications</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSection('history')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <History className="w-4 h-4 shrink-0" />
                        <span>My History</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSection('terms')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <FileText className="w-4 h-4 shrink-0" />
                        <span>Terms &amp; Policies</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className={`text-xs font-bold uppercase tracking-wider px-1 ${textMuted}`}>
                    Support
                  </h3>
                  <div
                    className={`rounded-2xl border overflow-hidden divide-y ${surfaceCard} ${
                      isDark ? 'divide-slate-800' : 'divide-[#c7c1b5]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setProfileSection('help-center')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <HelpCircle className="w-4 h-4 shrink-0" />
                        <span>Help Center</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setProfileSection('how-it-works')}
                      className="w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer"
                    >
                      <span className="flex items-center gap-3 font-semibold text-sm">
                        <Compass className="w-4 h-4 shrink-0" />
                        <span>How It Works</span>
                      </span>
                      <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {profileSection === 'manage-profile' && (
              <form
                onSubmit={handleProfileInfoSave}
                className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}
              >
                <div>
                  <h2 className="text-lg font-bold">Manage Profile</h2>
                  <p className={`text-xs ${textMuted}`}>
                    Update your display name or email address. When your email change is confirmed, you will sign in with your new email instead of your old one.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={fullNameInput}
                    onChange={(e) => setFullNameInput(e.target.value)}
                    placeholder="Enter your name"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                </div>

                {profileInfoError && (
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                    {profileInfoError}
                  </p>
                )}
                {profileInfoFeedback && (
                  <p className={`text-xs font-semibold ${textAccentStrong}`}>{profileInfoFeedback}</p>
                )}

                <button
                  type="submit"
                  disabled={savingProfileInfo}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  {savingProfileInfo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingProfileInfo ? 'Saving...' : 'Save Profile Changes'}</span>
                </button>
              </form>
            )}

            {profileSection === 'password-security' && (
              <form
                onSubmit={handlePasswordUpdate}
                className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">Password &amp; Security</h2>
                    <p className={`text-xs ${textMuted}`}>
                      Change your password or use Forgot Password to get a 6-digit email verification code.
                    </p>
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
                  <label className="block text-xs font-semibold mb-1">Current Password</label>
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
                      aria-label="Toggle current password visibility"
                      className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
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
                      aria-label="Toggle new password visibility"
                      className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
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
                      aria-label="Toggle confirm password visibility"
                      className={`absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer ${textMuted}`}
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
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                    {passwordError}
                  </p>
                )}
                {passwordSuccess && (
                  <p className={`text-xs font-semibold ${textAccentStrong}`}>{passwordSuccess}</p>
                )}

                <button
                  type="submit"
                  disabled={savingPassword}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  {savingPassword && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{savingPassword ? 'Updating...' : 'Update Password'}</span>
                </button>
              </form>
            )}

            {profileSection === 'notifications' && (
              <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold">Notifications &amp; Activity Log</h2>
                    <p className={`text-xs ${textMuted}`}>
                      Turn alerts on or off, and view everything you have done—top-ups, purchases, password changes, profile updates, and store alerts.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleNotifications}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                      notificationsEnabled ? 'bg-emerald-500 text-slate-950' : buttonSecondary
                    }`}
                  >
                    {notificationsEnabled ? 'Notifications: ON' : 'Notifications: OFF'}
                  </button>
                </div>

                {allNotifications.length === 0 ? (
                  <p className={`text-xs py-6 text-center ${textMuted}`}>No notifications recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {allNotifications.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-xl border p-3.5 text-xs space-y-1 ${surfaceSubtle}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-bold ${textAccentStrong}`}>{n.title}</span>
                          <span className={`text-[11px] ${textMuted}`}>{n.time}</span>
                        </div>
                        <p className="break-words">{n.detail}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileSection === 'history' && (
              <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}>
                <div>
                  <h2 className="text-lg font-bold">My History</h2>
                  <p className={`text-xs ${textMuted}`}>
                    Your completed deposits, account purchases, and library items.
                  </p>
                </div>

                {transactions.length === 0 ? (
                  <p className={`text-xs py-6 text-center ${textMuted}`}>No transactions yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${surfaceSubtle}`}
                      >
                        <div>
                          <div className="font-bold capitalize">
                            {tx.type === 'topup' ? 'Wallet Top-Up (Fapshi)' : 'Account Purchase'}
                          </div>
                          <div className={`text-xs ${textMuted}`}>
                            {new Date(tx.created_at).toLocaleString()}
                          </div>
                        </div>
                        <div className="text-right">
                          <div
                            className={`font-extrabold ${tx.type === 'topup' ? textAccentStrong : ''}`}
                          >
                            {tx.type === 'topup' ? '+' : '-'}
                            {Number(tx.amount_xaf).toLocaleString()} XAF
                          </div>
                          <div className="text-xs capitalize">{tx.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profileSection === 'terms' && (
              <div
                className={`rounded-2xl border p-4 sm:p-6 space-y-3 text-xs sm:text-sm leading-relaxed ${surfaceCard}`}
              >
                <h2 className="text-lg font-bold">Terms &amp; Policies</h2>
                <p className={textMuted}>
                  Every account listed on Social Vault is sold once and marked sold immediately upon purchase.
                </p>
                <p className={textMuted}>
                  Wallet deposits via Fapshi are credited upon payment confirmation. Please contact Help Center or 24/7 Support promptly if you encounter any login issue.
                </p>
              </div>
            )}

            {profileSection === 'help-center' && (
              <form
                onSubmit={handleSupportSubmit}
                className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}
              >
                <div className="flex items-center gap-2">
                  <Mail className={`w-5 h-5 ${textAccentStrong}`} />
                  <div>
                    <h2 className="text-lg font-bold">Help Center &amp; Customer Support</h2>
                    <p className={`text-xs ${textMuted}`}>
                      Send a message directly to the Social Vault admin email for help with orders, logins, or deposits.
                    </p>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Topic / Subject</label>
                  <input
                    type="text"
                    value={supportSubject}
                    onChange={(e) => setSupportSubject(e.target.value)}
                    placeholder="e.g., Login help, Top-up question, or account issue"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Your Message</label>
                  <textarea
                    rows={4}
                    required
                    value={supportMessage}
                    onChange={(e) => setSupportMessage(e.target.value)}
                    placeholder="Describe how our support team can help you..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 ${surfaceInput}`}
                  />
                </div>

                {supportError && (
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400">
                    {supportError}
                  </p>
                )}
                {supportFeedback && (
                  <p className={`text-xs font-semibold ${textAccentStrong}`}>{supportFeedback}</p>
                )}

                <button
                  type="submit"
                  disabled={sendingSupport}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  {sendingSupport ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{sendingSupport ? 'Sending...' : 'Send Message to Admin'}</span>
                </button>
              </form>
            )}

            {profileSection === 'how-it-works' && (
              <div className={`rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}>
                <div>
                  <h2 className="text-lg font-bold">How Social Vault Works</h2>
                  <p className={`text-xs sm:text-sm ${textMuted}`}>
                    A quick walkthrough of your dashboard so you can deposit, buy, and manage your accounts with confidence.
                  </p>
                </div>

                <div className="space-y-3 text-xs sm:text-sm">
                  <div className={`rounded-xl border p-3.5 ${surfaceSubtle}`}>
                    <div className={`font-bold mb-1 ${textAccentStrong}`}>1. Top Up Your Wallet</div>
                    <p className={textMuted}>
                      Click <strong>Top Up Wallet</strong>, pick or enter an amount in XAF, and complete payment via Fapshi. Use <strong>Verify Payment</strong> anytime to refresh your balance.
                    </p>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${surfaceSubtle}`}>
                    <div className={`font-bold mb-1 ${textAccentStrong}`}>
                      2. Choose Platform &amp; Account Age
                    </div>
                    <p className={textMuted}>
                      In <strong>Buy Accounts</strong>, select a platform, pick an account age tier, check live stock, and click <strong>Pay &amp; Get Login</strong>. Each account is sold strictly once.
                    </p>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${surfaceSubtle}`}>
                    <div className={`font-bold mb-1 ${textAccentStrong}`}>
                      3. Access Credentials in My Library
                    </div>
                    <p className={textMuted}>
                      Credentials appear right after checkout and stay saved in <strong>My Library</strong> so you can copy them whenever needed.
                    </p>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${surfaceSubtle}`}>
                    <div className={`font-bold mb-1 ${textAccentStrong}`}>
                      4. Track Updates &amp; Get Support
                    </div>
                    <p className={textMuted}>
                      Check the top <strong>Notification Bell</strong> or <strong>Profile &gt; Notifications</strong> for deposits, purchases, new platforms/ages, restocks, and promotions. Reach support via <strong>Help Center</strong> or <strong>24/7 Support</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <ForgotPasswordModal
        isOpen={forgotModalOpen}
        onClose={() => setForgotModalOpen(false)}
        defaultEmail={profile?.email || ''}
      />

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
              Contact: <strong className="text-white">Social Vault</strong>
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