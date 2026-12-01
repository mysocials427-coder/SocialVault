'use client';

import { useEffect, useState, useCallback, Suspense, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import ForgotPasswordModal from '@/components/ForgotPasswordModal';
import PlatformIcon from '@/components/PlatformIcon';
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
  ChevronDown,
  Send,
  Mail,
  ArrowLeft,
  ExternalLink,
} from 'lucide-react';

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
  icon_key?: string | null;
  icon_url?: string | null;
  is_active: boolean;
  has_directories?: boolean | null;
  direct_price_xaf?: number | null;
  created_at?: string | null;
}

interface PlatformDirectory {
  id: string;
  platform_id: string;
  name: string;
  description?: string | null;
  price_xaf?: number | null;
  notes?: string | null;
  link_url?: string | null;
  link_label?: string | null;
  image_url?: string | null;
  sort_order?: number | null;
  is_active: boolean;
  created_at?: string | null;
}

interface AgeTier {
  id: string;
  platform_id: string;
  directory_id?: string | null;
  label: string;
  price_xaf: number;
  description: string | null;
  created_at?: string | null;
}

interface PurchasedAccount {
  id: string;
  platform_id: string;
  age_tier_id?: string | null;
  directory_id?: string | null;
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

type ProfileSection =
  | 'menu'
  | 'manage-profile'
  | 'password-security'
  | 'notifications'
  | 'history'
  | 'terms'
  | 'help-center'
  | 'how-it-works';

function resolveDirectoryLink(rawLink?: string | null): string | null {
  if (!rawLink) return null;
  const trimmed = rawLink.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('file:')
  ) {
    return null;
  }

  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return `https://${trimmed.replace(/^\/+/, '')}`;
}

function resolveDirectoryImage(rawImage?: string | null): string | null {
  if (!rawImage) return null;
  const trimmed = rawImage.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function ClientDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [supabase] = useState(() => createClient());

  const [profile, setProfile] = useState<Profile | null>(null);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [directories, setDirectories] = useState<PlatformDirectory[]>([]);
  const [ageTiers, setAgeTiers] = useState<AgeTier[]>([]);
  const [library, setLibrary] = useState<PurchasedAccount[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [broadcasts, setBroadcasts] = useState<AdminBroadcastNotification[]>([]);

  const [activePlatformId, setActivePlatformId] = useState<string | null>(null);
  const [selectedDirectoryId, setSelectedDirectoryId] = useState<string>('');
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'store' | 'library' | 'profile'>('store');
  const [profileSection, setProfileSection] = useState<ProfileSection>('menu');

  const [loading, setLoading] = useState(true);
  const [verifyingTopup, setVerifyingTopup] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);

  // Instant credential pop-up after Fapshi payment completes
  const [deliveredPopup, setDeliveredPopup] = useState<{
    title: string;
    credentials: Record<string, string>;
  } | null>(null);

  const [bellOpen, setBellOpen] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [lastSeenBellAt, setLastSeenBellAt] = useState<number>(0);

  const [topupModalOpen, setTopupModalOpen] = useState(false);
  const [topupAmount, setTopupAmount] = useState<string>('2000');
  const [initiatingTopup, setInitiatingTopup] = useState(false);

  const [supportModalOpen, setSupportModalOpen] = useState(false);

  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [fullNameInput, setFullNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [savingProfileInfo, setSavingProfileInfo] = useState(false);
  const [profileInfoFeedback, setProfileInfoFeedback] = useState<string | null>(null);
  const [profileInfoError, setProfileInfoError] = useState<string | null>(null);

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

  const loadDashboardData = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/login');
        return;
      }

      const [
        { data: profileData },
        { data: platformsData },
        { data: directoriesData },
        { data: tiersData },
        { data: libraryData },
        { data: txData },
        { data: broadcastsData },
      ] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', user.id).single(),
        supabase.from('platforms').select('*').eq('is_active', true).order('name'),
        supabase
          .from('platform_directories')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),
        supabase.from('age_tiers').select('*').order('price_xaf', { ascending: true }),
        supabase
          .from('account_inventory')
          .select(
            'id, platform_id, age_tier_id, directory_id, credentials, purchased_at, platforms(name), age_tiers(label)'
          )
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
      setActivePlatformId((prev) =>
        prev && activePlatforms.some((p) => p.id === prev) ? prev : null
      );

      setDirectories((directoriesData || []) as PlatformDirectory[]);
      setAgeTiers((tiersData || []) as AgeTier[]);
      setLibrary((libraryData || []) as unknown as PurchasedAccount[]);
      setTransactions((txData || []) as TransactionItem[]);
      setBroadcasts((broadcastsData || []) as AdminBroadcastNotification[]);
      setLoading(false);
    },
    [router, supabase]
  );

  useEffect(() => {
    loadDashboardData(true);

    const channel = supabase
      .channel('client-dashboard-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'platforms' }, () => {
        void loadDashboardData(false);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'platform_directories' },
        () => {
          void loadDashboardData(false);
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'age_tiers' }, () => {
        void loadDashboardData(false);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'account_inventory' },
        () => {
          void loadDashboardData(false);
        }
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        void loadDashboardData(false);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, () => {
        void loadDashboardData(false);
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'admin_notifications' },
        () => {
          void loadDashboardData(false);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [loadDashboardData, supabase]);

  const verifyPurchaseReturn = useCallback(async () => {
    setVerifyingTopup(true);
    try {
      const res = await fetch('/api/purchase/verify', { method: 'POST' });
      const data = await res.json();
      await loadDashboardData(false);

      if (res.ok && data?.credentials) {
        setDeliveredPopup({
          title: data?.itemTitle || 'Purchased Account Credentials',
          credentials: data.credentials as Record<string, string>,
        });
        setBannerSuccess('Payment confirmed! Your login details are shown below and saved in Library.');
      }
    } catch {
      setBannerError('Could not verify purchase status right now.');
    } finally {
      setVerifyingTopup(false);
    }
  }, [loadDashboardData]);

  const verifyPendingTopups = useCallback(
    async (showFeedback = false) => {
      setVerifyingTopup(true);
      try {
        const res = await fetch('/api/topup/verify', { method: 'POST' });
        const data = await res.json();
        await loadDashboardData(false);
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
    const purchaseParam = searchParams.get('purchase');
    const topupParam = searchParams.get('topup');

    if (purchaseParam === 'checking' || purchaseParam === 'completed') {
      void verifyPurchaseReturn();
    } else if (topupParam === 'checking') {
      void verifyPendingTopups(true);
    }
  }, [searchParams, verifyPurchaseReturn, verifyPendingTopups]);

  const activePlatform = useMemo(
    () => platforms.find((p) => p.id === activePlatformId) || null,
    [platforms, activePlatformId]
  );

  const directoriesForActivePlatform = useMemo(() => {
    if (!activePlatform) return [];
    return directories.filter((d) => d.platform_id === activePlatform.id && d.is_active);
  }, [activePlatform, directories]);

  const selectedDirectoryObj = useMemo(
    () => directoriesForActivePlatform.find((d) => d.id === selectedDirectoryId) || null,
    [directoriesForActivePlatform, selectedDirectoryId]
  );

  const tiersForSelection = useMemo(() => {
    if (!activePlatform) return [];
    if (directoriesForActivePlatform.length > 0) {
      if (!selectedDirectoryId) return [];
      return ageTiers.filter(
        (t) => t.platform_id === activePlatform.id && t.directory_id === selectedDirectoryId
      );
    }
    return ageTiers.filter((t) => t.platform_id === activePlatform.id && !t.directory_id);
  }, [activePlatform, directoriesForActivePlatform, selectedDirectoryId, ageTiers]);

  useEffect(() => {
    if (!activePlatform) {
      setSelectedDirectoryId('');
      setSelectedTierId('');
      return;
    }

    if (directoriesForActivePlatform.length > 0) {
      if (!directoriesForActivePlatform.some((d) => d.id === selectedDirectoryId)) {
        setSelectedDirectoryId(directoriesForActivePlatform[0].id);
      }
    } else {
      setSelectedDirectoryId('');
    }
  }, [activePlatform, directoriesForActivePlatform, selectedDirectoryId]);

  useEffect(() => {
    if (tiersForSelection.length > 0) {
      if (!tiersForSelection.some((t) => t.id === selectedTierId)) {
        setSelectedTierId(tiersForSelection[0].id);
      }
    } else {
      setSelectedTierId('');
    }
  }, [tiersForSelection, selectedTierId]);

  const handleSelectPlatform = (platform: Platform) => {
    setBannerError(null);
    const hasDirs = platform.has_directories !== false;
    const platformDirs = directories.filter((d) => d.platform_id === platform.id && d.is_active);
    const platformTiers = ageTiers.filter((t) => t.platform_id === platform.id);

    if (!hasDirs || (platformDirs.length === 0 && platformTiers.length === 0)) {
      const query = new URLSearchParams({
        platformId: platform.id,
        direct: '1',
      });
      router.push(`/checkout?${query.toString()}`);
      return;
    }

    setActivePlatformId(platform.id);
    const firstDir = platformDirs[0];
    setSelectedDirectoryId(firstDir?.id || '');
    const initialTiers = firstDir
      ? ageTiers.filter((t) => t.platform_id === platform.id && t.directory_id === firstDir.id)
      : ageTiers.filter((t) => t.platform_id === platform.id && !t.directory_id);
    setSelectedTierId(initialTiers[0]?.id || '');
  };

  const handleProceedToCheckout = () => {
    if (!activePlatform) return;
    const params = new URLSearchParams({
      platformId: activePlatform.id,
    });
    if (selectedDirectoryId) {
      params.set('directoryId', selectedDirectoryId);
    }
    if (tiersForSelection.length > 0 && selectedTierId) {
      params.set('tierId', selectedTierId);
    }
    if (
      tiersForSelection.length === 0 &&
      typeof selectedDirectoryObj?.price_xaf === 'number' &&
      selectedDirectoryObj.price_xaf > 0
    ) {
      params.set('priceXaf', String(selectedDirectoryObj.price_xaf));
    }
    router.push(`/checkout?${params.toString()}`);
  };

  const walletBalance = Number(profile?.wallet_balance ?? 0);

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
      const createdTs = p.created_at ? new Date(p.created_at).getTime() : Date.now();
      items.push({
        id: `platform-${p.id}`,
        title: `Platform Available: ${p.name}`,
        detail: p.description || 'Active catalog item',
        time: p.created_at ? new Date(p.created_at).toLocaleString() : 'Live catalog',
        timestamp: createdTs,
        kind: 'platform',
      });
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
      // ignore storage error
    }

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions, platforms, broadcasts]);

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
      recordAccountActivity(
        'Support Message Sent',
        `Sent "${cleanedSubject}" to Social Vault support.`
      );
      setSupportFeedback('Your message has been sent to the admin email.');
    } catch {
      setSupportError('Network error while sending support message.');
    } finally {
      setSendingSupport(false);
    }
  };

  const handleLogout = () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setBellOpen(false);
    setProfile(null);
    setPlatforms([]);
    setDirectories([]);
    setAgeTiers([]);
    setLibrary([]);
    setTransactions([]);
    setBroadcasts([]);

    void supabase.auth
      .signOut({ scope: 'local' })
      .then(({ error }) => {
        if (error) {
          console.warn('Local sign-out completed, but server-side token revocation failed.', error);
        }
      })
      .catch((error: unknown) => {
        console.error('Could not complete local sign-out.', error);
      });

    router.replace('/login');
    router.refresh();

    window.setTimeout(() => {
      if (window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }, 500);
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full overflow-x-hidden bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400 shrink-0" />
        <span className="text-sm">Loading your dashboard...</span>
      </div>
    );
  }

  const isDark = theme === 'dark';
  const displayName = profile?.full_name || profile?.email?.split('@')[0] || 'Client';

  const surfaceCanvas = isDark ? 'bg-slate-950 text-slate-100' : 'bg-[#d8d4cc] text-[#18181b]';
  const surfaceHeader = isDark
    ? 'border-slate-800 bg-slate-900/90'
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
  const textMuted = isDark ? 'text-slate-400' : 'text-[#27272a]';
  const textAccent = isDark ? 'text-emerald-400' : 'text-[#065f46]';
  const textAccentStrong = isDark ? 'text-emerald-300' : 'text-[#064e3b]';
  const textDangerInline = isDark ? 'text-red-400 font-semibold' : 'text-[#dc2626] font-bold';
  const noticeDangerBox = isDark
    ? 'bg-red-500/18 border-red-500/45 text-red-200'
    : 'bg-[#dc2626] border-[#b91c1c] text-white font-bold shadow-sm';
  const buttonSecondary = isDark
    ? 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
    : 'bg-[#cfc9bd] hover:bg-[#c3bdb0] text-[#18181b] border-[#b7b0a2]';
  const instantButtonFeedback =
    'touch-manipulation select-none active:scale-[0.98] active:brightness-90';

  const selectedTierObj = tiersForSelection.find((t) => t.id === selectedTierId) || null;
  const directoryPriceXaf =
    typeof selectedDirectoryObj?.price_xaf === 'number' && selectedDirectoryObj.price_xaf > 0
      ? selectedDirectoryObj.price_xaf
      : null;

  const safeDirLink = resolveDirectoryLink(selectedDirectoryObj?.link_url);
  const safeDirImage = resolveDirectoryImage(selectedDirectoryObj?.image_url);
  const dirNotesText = selectedDirectoryObj?.notes?.trim() || '';
  const hasDirectoryExtraInfo = Boolean(dirNotesText || safeDirLink || safeDirImage);

  return (
    <div
      className={`min-h-screen w-full max-w-full min-w-0 overflow-x-hidden transition-colors ${surfaceCanvas}`}
    >
      <header className={`border-b backdrop-blur sticky top-0 z-20 w-full ${surfaceHeader}`}>
        <div className="w-full min-w-0 max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 font-bold text-sm sm:text-lg min-w-0">
            <ShieldCheck className={`w-5 h-5 sm:w-6 sm:h-6 shrink-0 ${textAccent}`} />
            <span className="truncate">Social Vault</span>
            <span
              className={`text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 whitespace-nowrap ${surfaceSubtle}`}
            >
              Client Area
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
            <div
              className={`flex items-center gap-1.5 sm:gap-2 border px-2.5 sm:px-3.5 py-1.5 rounded-xl shrink-0 ${surfaceSubtle}`}
            >
              <Wallet className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${textAccent}`} />
              <span className={`text-xs hidden sm:inline ${textMuted}`}>Balance:</span>
              <span className={`text-xs sm:text-sm font-bold whitespace-nowrap ${textAccentStrong}`}>
                {walletBalance.toLocaleString()} XAF
              </span>
            </div>

            <button
              type="button"
              onClick={handleOpenBell}
              aria-label="Notifications"
              className={`relative p-2 rounded-xl border transition cursor-pointer shrink-0 ${buttonSecondary} ${instantButtonFeedback}`}
            >
              <Bell className="w-4 h-4" />
              {unreadBellCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                    isDark ? 'bg-emerald-500 text-slate-950' : 'bg-[#065f46] text-[#f4f2ed]'
                  }`}
                >
                  {unreadBellCount > 9 ? '9+' : unreadBellCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title={isLoggingOut ? 'Signing Out...' : 'Sign Out'}
              aria-label="Sign Out"
              disabled={isLoggingOut}
              aria-busy={isLoggingOut}
              className={`p-2 rounded-xl border transition cursor-pointer shrink-0 disabled:opacity-70 ${buttonSecondary} ${instantButtonFeedback}`}
            >
              {isLoggingOut ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LogOut className="w-4 h-4" />
              )}
            </button>

            {bellOpen && (
              <div
                className={`absolute right-0 top-12 w-72 sm:w-96 max-w-[calc(100vw-1.5rem)] max-h-[75vh] overflow-y-auto rounded-2xl border p-4 shadow-xl z-40 space-y-3 ${
                  isDark ? 'bg-slate-900 border-slate-700' : 'bg-[#e5e1d8] border-[#b7b0a2]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold">Latest Updates</span>
                  <button
                    type="button"
                    onClick={() => setBellOpen(false)}
                    className={`p-1 rounded-lg hover:opacity-75 cursor-pointer ${instantButtonFeedback}`}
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

      <main className="w-full max-w-6xl min-w-0 mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-5 sm:space-y-8">
        <section
          className={`w-full min-w-0 rounded-2xl border p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 ${
            isDark
              ? 'bg-gradient-to-r from-emerald-500/15 via-slate-900 to-slate-900 border-emerald-500/25'
              : 'bg-gradient-to-r from-[#065f46]/15 via-[#e5e1d8] to-[#dcd7cd] border-[#c4beb2]'
          }`}
        >
          <div className="min-w-0 flex-1">
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider mb-1.5 ${textAccent}`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Welcome back</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold break-words">
              Welcome, {displayName}!
            </h1>
            <p className={`text-xs sm:text-base mt-1.5 max-w-2xl leading-relaxed break-words ${textMuted}`}>
              Top up your wallet via MTN or Orange Money with Fapshi, pick your platform and account age,
              and get instant login credentials delivered straight to your screen and personal library.
            </p>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-2.5 sm:gap-3 shrink-0 w-full lg:w-64">
            <button
              type="button"
              onClick={() => setTopupModalOpen(true)}
              className={`inline-flex w-full items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${instantButtonFeedback}`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Top Up Wallet</span>
            </button>
            <button
              type="button"
              onClick={() => verifyPendingTopups(true)}
              disabled={verifyingTopup}
              aria-busy={verifyingTopup}
              className={`inline-flex w-full items-center justify-center gap-2 border font-medium px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${buttonSecondary} ${instantButtonFeedback}`}
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${verifyingTopup ? 'animate-spin' : ''}`} />
              <span>{verifyingTopup ? 'Verifying...' : 'Verify Payment'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSupportModalOpen(true)}
              className={`inline-flex w-full items-center justify-center gap-2 border font-semibold px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${buttonSecondary} ${textAccentStrong} ${instantButtonFeedback}`}
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span>24/7 Support</span>
            </button>
          </div>
        </section>

        {bannerError && (
          <div
            className={`w-full min-w-0 p-3.5 sm:p-4 rounded-xl border text-xs sm:text-sm flex items-start sm:items-center justify-between gap-3 font-semibold ${noticeDangerBox}`}
          >
            <span className="break-words min-w-0">{bannerError}</span>
            <button
              type="button"
              onClick={() => setBannerError(null)}
              className={`hover:opacity-80 shrink-0 cursor-pointer ${instantButtonFeedback}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {bannerSuccess && (
          <div className="w-full min-w-0 p-3.5 sm:p-4 rounded-xl bg-emerald-500/18 border border-[#065f46]/40 dark:border-emerald-500/35 text-[#064e3b] dark:text-emerald-300 text-xs sm:text-sm flex items-start sm:items-center justify-between gap-3 font-medium">
            <span className="flex items-start sm:items-center gap-2 break-words min-w-0">
              <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 sm:mt-0 ${textAccent}`} />
              <span>{bannerSuccess}</span>
            </span>
            <button
              type="button"
              onClick={() => setBannerSuccess(null)}
              className={`hover:opacity-80 shrink-0 cursor-pointer ${instantButtonFeedback}`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          className={`grid grid-cols-3 gap-2.5 sm:gap-3 pb-3 border-b w-full min-w-0 ${
            isDark ? 'border-slate-800' : 'border-[#c4beb2]'
          }`}
        >
          {(
            [
              { id: 'store', label: 'Buy', icon: ShoppingBag, badge: null },
              { id: 'library', label: 'Library', icon: BookOpen, badge: library.length },
              { id: 'profile', label: 'Profile', icon: UserCircle2, badge: null },
            ] as const
          ).map(({ id, label, icon: Icon, badge }) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveTab(id);
                  if (id === 'store') setActivePlatformId(null);
                  if (id === 'profile') setProfileSection('menu');
                }}
                className={`relative flex min-w-0 flex-col items-center justify-center gap-1.5 py-3.5 px-2 sm:px-4 rounded-2xl text-xs sm:text-sm font-semibold transition cursor-pointer border text-center ${instantButtonFeedback} ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 border-emerald-500 shadow-sm'
                    : buttonSecondary
                }`}
              >
                {badge !== null && (
                  <span
                    className={`absolute top-2 right-2 min-w-4 h-4 px-1 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                      isSelected
                        ? 'bg-slate-950 text-emerald-400'
                        : isDark
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-[#065f46] text-[#f4f2ed]'
                    }`}
                  >
                    {badge}
                  </span>
                )}
                <Icon className="w-5 h-5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: STORE */}
        {activeTab === 'store' && !activePlatform && (
          <div className={`w-full min-w-0 rounded-2xl border p-4 sm:p-6 space-y-5 ${surfaceCard}`}>
            <div className="border-l-4 border-emerald-500 pl-3">
              <h2 className="text-base sm:text-xl font-extrabold">
                Choose platform you want to explore
              </h2>
              <p className={`text-xs sm:text-sm mt-0.5 ${textMuted}`}>
                Select from the social media and applications available below.
              </p>
            </div>

            {platforms.length === 0 ? (
              <p className={`text-sm py-8 text-center ${textMuted}`}>
                No platforms are currently visible. Please check back soon.
              </p>
            ) : (
              <div className="grid w-full min-w-0 grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                {platforms.map((platform) => (
                  <button
                    key={platform.id}
                    type="button"
                    onClick={() => handleSelectPlatform(platform)}
                    className={`group flex flex-col items-center justify-center gap-2.5 p-4 rounded-2xl border text-center transition cursor-pointer ${surfaceSubtle} hover:border-emerald-500/60 ${instantButtonFeedback}`}
                  >
                    <PlatformIcon
                      name={platform.name}
                      iconKey={platform.icon_key}
                      iconUrl={platform.icon_url}
                    />
                    <span className="text-xs sm:text-sm font-bold leading-snug break-words">
                      {platform.name}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 1B: PLATFORM DIRECTORY & AGE VIEW */}
        {activeTab === 'store' && activePlatform && (
          <div className="w-full min-w-0 space-y-5">
            <button
              type="button"
              onClick={() => setActivePlatformId(null)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${buttonSecondary} ${instantButtonFeedback}`}
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Back to Platforms</span>
            </button>

            <div className={`w-full min-w-0 rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}>
              <div className="flex items-center gap-3">
                <PlatformIcon
                  name={activePlatform.name}
                  iconKey={activePlatform.icon_key}
                  iconUrl={activePlatform.icon_url}
                />
                <div className="min-w-0">
                  <h2 className="text-lg sm:text-2xl font-extrabold break-words">
                    Choose {activePlatform.name} directory
                  </h2>
                  {activePlatform.description && (
                    <p className={`text-xs sm:text-sm mt-0.5 ${textMuted}`}>
                      {activePlatform.description}
                    </p>
                  )}
                </div>
              </div>

              {directoriesForActivePlatform.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                  {directoriesForActivePlatform.map((dir) => {
                    const isSelected = dir.id === selectedDirectoryId;
                    const dirTiers = ageTiers.filter(
                      (t) => t.platform_id === activePlatform.id && t.directory_id === dir.id
                    );
                    const showDirPrice =
                      dirTiers.length === 0 && typeof dir.price_xaf === 'number' && dir.price_xaf > 0;
                    return (
                      <button
                        key={dir.id}
                        type="button"
                        onClick={() => setSelectedDirectoryId(dir.id)}
                        className={`p-4 rounded-xl border text-left transition cursor-pointer ${instantButtonFeedback} ${
                          isSelected
                            ? 'bg-emerald-500/18 border-[#065f46] dark:border-emerald-500'
                            : surfaceSubtle
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm break-words">{dir.name}</span>
                          {showDirPrice && (
                            <span className={`text-xs font-extrabold whitespace-nowrap ${textAccentStrong}`}>
                              {Number(dir.price_xaf).toLocaleString()} XAF
                            </span>
                          )}
                        </div>
                        {dir.description && (
                          <div className={`text-xs mt-1 break-words ${textMuted}`}>
                            {dir.description}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {hasDirectoryExtraInfo && selectedDirectoryObj && (
                <div className={`rounded-xl border p-4 space-y-3 mt-3 ${surfaceSubtle}`}>
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {selectedDirectoryObj.name} Details
                  </div>

                  {dirNotesText && (
                    <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-line break-words">
                      {dirNotesText}
                    </p>
                  )}

                  {safeDirLink && (
                    <div>
                      <a
                        href={safeDirLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition"
                      >
                        <span>{selectedDirectoryObj.link_label?.trim() || 'Open Link'}</span>
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </div>
                  )}

                  {safeDirImage && (
                    <div className="pt-1">
                      <img
                        src={safeDirImage}
                        alt={`${selectedDirectoryObj.name} preview`}
                        className="max-h-64 w-auto max-w-full rounded-xl border border-slate-800 object-contain"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className={`w-full min-w-0 rounded-2xl border p-4 sm:p-6 space-y-4 ${surfaceCard}`}>
              {tiersForSelection.length > 0 ? (
                <>
                  <div>
                    <h3 className="text-sm sm:text-base font-bold">Select Age</h3>
                    <p className={`text-xs mt-0.5 ${textMuted}`}>
                      Choose how old you want your selection to be.
                    </p>
                  </div>

                  <div className="relative">
                    <label htmlFor="directory-age-dropdown" className="sr-only">
                      Select Age
                    </label>
                    <select
                      id="directory-age-dropdown"
                      value={selectedTierId}
                      onChange={(e) => setSelectedTierId(e.target.value)}
                      className={`w-full appearance-none pl-4 pr-10 py-3 rounded-xl border text-sm font-semibold focus:outline-none focus:border-[#065f46] dark:focus:border-emerald-500 cursor-pointer ${surfaceInput} ${instantButtonFeedback}`}
                    >
                      {tiersForSelection.map((tier) => (
                        <option key={tier.id} value={tier.id}>
                          {tier.label} — {Number(tier.price_xaf).toLocaleString()} XAF
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className={`w-4 h-4 pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 ${textMuted}`}
                    />
                  </div>

                  {selectedTierObj?.description && (
                    <p className={`text-xs break-words ${textMuted}`}>{selectedTierObj.description}</p>
                  )}
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold">
                      {selectedDirectoryObj?.name || activePlatform.name}
                    </h3>
                    <p className={`text-xs mt-0.5 ${textMuted}`}>Ready for checkout.</p>
                  </div>
                  {directoryPriceXaf !== null && (
                    <span className={`text-base sm:text-lg font-extrabold ${textAccentStrong}`}>
                      {directoryPriceXaf.toLocaleString()} XAF
                    </span>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleProceedToCheckout}
                className={`w-full sm:w-auto px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer ${instantButtonFeedback}`}
              >
                Continue to Checkout
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: MY LIBRARY */}
        {activeTab === 'library' && (
          <div className="w-full min-w-0 space-y-4">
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
                  Complete checkout and your login details will appear here automatically.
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
                          {item.platforms?.name || 'Account'}
                        </span>
                        {item.age_tiers?.label && (
                          <span
                            className={`text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/18 border border-[#065f46]/35 dark:border-emerald-500/30 font-semibold ${textAccentStrong}`}
                          >
                            {item.age_tiers.label}
                          </span>
                        )}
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
                          className={`flex items-center justify-between gap-2 border px-3 py-2 rounded-xl text-xs min-w-0 ${surfaceSubtle}`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className={`capitalize mr-2 ${textMuted}`}>{key}:</span>
                            <span className="font-mono break-all">{String(val)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopyValue(`${item.id}-${key}`, String(val))}
                            className={`p-1.5 rounded-lg border shrink-0 cursor-pointer ${buttonSecondary} ${instantButtonFeedback}`}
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
          <div className="w-full min-w-0 max-w-3xl mx-auto space-y-5">
            {profileSection !== 'menu' && (
              <button
                type="button"
                onClick={() => setProfileSection('menu')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${buttonSecondary} ${instantButtonFeedback}`}
              >
                <span>&larr; Back to Profile</span>
              </button>
            )}

            {profileSection === 'menu' && (
              <div className="space-y-5">
                <div
                  className={`rounded-2xl border p-4 sm:p-5 flex items-center gap-3 sm:gap-4 min-w-0 ${surfaceCard}`}
                >
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border flex items-center justify-center shrink-0 ${surfaceSubtle}`}
                  >
                    <User className={`w-6 h-6 sm:w-7 sm:h-7 ${textAccentStrong}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base sm:text-xl font-extrabold truncate">{displayName}</h2>
                    <p className={`text-xs sm:text-sm truncate ${textMuted}`}>{profile?.email}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleThemeChange('dark')}
                      className={`p-2 rounded-xl border cursor-pointer ${instantButtonFeedback} ${
                        isDark ? 'bg-emerald-500 text-slate-950 border-emerald-500' : buttonSecondary
                      }`}
                      title="Dark Mode"
                    >
                      <Moon className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleThemeChange('light')}
                      className={`p-2 rounded-xl border cursor-pointer ${instantButtonFeedback} ${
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
                    {(
                      [
                        { id: 'manage-profile', label: 'Manage Profile', icon: User },
                        { id: 'password-security', label: 'Password & Security', icon: KeyRound },
                        { id: 'notifications', label: 'Notifications', icon: Bell },
                        { id: 'history', label: 'My History', icon: History },
                        { id: 'terms', label: 'Terms & Policies', icon: FileText },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setProfileSection(id)}
                        className={`w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer ${instantButtonFeedback}`}
                      >
                        <span className="flex items-center gap-3 font-semibold text-sm min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{label}</span>
                        </span>
                        <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                      </button>
                    ))}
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
                    {(
                      [
                        { id: 'help-center', label: 'Help Center', icon: HelpCircle },
                        { id: 'how-it-works', label: 'How It Works', icon: Compass },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setProfileSection(id)}
                        className={`w-full px-4 sm:px-5 py-4 flex items-center justify-between gap-3 text-left hover:opacity-85 cursor-pointer ${instantButtonFeedback}`}
                      >
                        <span className="flex items-center gap-3 font-semibold text-sm min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{label}</span>
                        </span>
                        <ChevronRight className={`w-4 h-4 shrink-0 ${textMuted}`} />
                      </button>
                    ))}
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

                {profileInfoError && <p className={`text-xs ${textDangerInline}`}>{profileInfoError}</p>}
                {profileInfoFeedback && (
                  <p className={`text-xs font-semibold ${textAccentStrong}`}>{profileInfoFeedback}</p>
                )}

                <button
                  type="submit"
                  disabled={savingProfileInfo}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer ${instantButtonFeedback}`}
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
                    className={`text-xs font-bold hover:underline cursor-pointer ${textAccentStrong} ${instantButtonFeedback}`}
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

                {passwordError && <p className={`text-xs ${textDangerInline}`}>{passwordError}</p>}
                {passwordSuccess && (
                  <p className={`text-xs font-semibold ${textAccentStrong}`}>{passwordSuccess}</p>
                )}

                <button
                  type="submit"
                  disabled={savingPassword}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer ${instantButtonFeedback}`}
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
                      Live updates for deposits, purchases, platforms, promotions, and account activity.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleToggleNotifications}
                    className={`px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${instantButtonFeedback} ${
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
                    Your completed deposits and account purchases.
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

                {supportError && <p className={`text-xs ${textDangerInline}`}>{supportError}</p>}
                {supportFeedback && (
                  <p className={`text-xs font-semibold ${textAccentStrong}`}>{supportFeedback}</p>
                )}

                <button
                  type="submit"
                  disabled={sendingSupport}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer ${instantButtonFeedback}`}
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
                      2. Choose Platform, Directory &amp; Age
                    </div>
                    <p className={textMuted}>
                      Pick a platform on the dashboard, choose a directory and age if applicable, and proceed to the dedicated <strong>Checkout</strong> page. Direct platforms go straight to checkout.
                    </p>
                  </div>

                  <div className={`rounded-xl border p-3.5 ${surfaceSubtle}`}>
                    <div className={`font-bold mb-1 ${textAccentStrong}`}>
                      3. Access Credentials in My Library
                    </div>
                    <p className={textMuted}>
                      Credentials appear immediately in a pop-up after payment and stay saved in <strong>My Library</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Immediate Credential Pop-Up After Purchase */}
      {deliveredPopup && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4 text-slate-100">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-base">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <span>{deliveredPopup.title}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDeliveredPopup(null);
                  setActiveTab('library');
                }}
                aria-label="Close credentials pop-up"
                className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer ${instantButtonFeedback}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-400">
              Closing this window keeps your login details safely stored in your Library.
            </p>

            <div className="space-y-2">
              {Object.entries(deliveredPopup.credentials).map(([key, val]) => (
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
                    onClick={() => handleCopyValue(`popup-${key}`, String(val))}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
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
              onClick={() => {
                setDeliveredPopup(null);
                setActiveTab('library');
              }}
              className={`w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer ${instantButtonFeedback}`}
            >
              Close &amp; View in Library
            </button>
          </div>
        </div>
      )}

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
                className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0 ${instantButtonFeedback}`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              You should proceed to chat with our support team on WhatsApp if you have any{' '}
              <strong className="text-white">account login</strong> or{' '}
              <strong className="text-white">technical issues</strong>.
            </p>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSupportModalOpen(false)}
                className={`px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs sm:text-sm transition cursor-pointer ${instantButtonFeedback}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleProceedToWhatsAppSupport}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer ${instantButtonFeedback}`}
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
                className={`p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0 ${instantButtonFeedback}`}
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
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${instantButtonFeedback} ${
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
                className={`w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer ${instantButtonFeedback}`}
              >
                {initiatingTopup && <Loader2 className="w-4 h-4 animate-spin shrink-0" />}
                <span>{initiatingTopup ? 'Redirecting to Fapshi...' : 'Continue with Fapshi'}</span>
              </button>
            </form>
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
        <div className="min-h-screen w-full overflow-x-hidden bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
          <Loader2 className="w-5 h-5 animate-spin text-emerald-400 shrink-0" />
          <span className="text-sm">Loading your dashboard...</span>
        </div>
      }
    >
      <ClientDashboardContent />
    </Suspense>
  );
}