'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import PlatformIcon, { PLATFORM_ICON_PRESETS } from '@/components/PlatformIcon';
import SmsServiceSelector from '@/components/SmsServiceSelector';
import {
  ShieldCheck,
  Layers,
  KeyRound,
  PackageCheck,
  Users,
  Wallet,
  LogOut,
  Plus,
  Trash2,
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Settings,
  Send,
  Megaphone,
  Lock,
  PhoneCall,
} from 'lucide-react';

interface Platform {
  id: string;
  name: string;
  description: string | null;
  icon_key?: string | null;
  icon_url?: string | null;
  has_directories?: boolean | null;
  direct_price_xaf?: number | null;
  is_active: boolean;
}

interface PlatformDirectory {
  id: string;
  platform_id: string;
  name: string;
  description: string | null;
  price_xaf?: number | null;
  notes?: string | null;
  link_url?: string | null;
  link_label?: string | null;
  image_url?: string | null;
  sort_order: number;
  is_active: boolean;
}

interface AgeTier {
  id: string;
  platform_id: string;
  directory_id?: string | null;
  label: string;
  price_xaf: number;
  description: string | null;
}

interface SmsServicePricingRow {
  id: string;
  country_code: string;
  country_name: string;
  service_code: string;
  service_name: string;
  retail_price_xaf: number;
  is_active: boolean;
  updated_at?: string;
}

interface InventoryRow {
  id: string;
  platform_id: string;
  directory_id?: string | null;
  age_tier_id?: string | null;
  credentials: Record<string, string>;
  status: 'available' | 'sold';
  buyer_id: string | null;
  purchased_at: string | null;
  created_at: string;
}

interface UserProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  role: 'client' | 'admin';
  wallet_balance: number;
  is_suspended: boolean;
  suspended_reason: string | null;
  created_at: string;
}

interface TransactionRow {
  id: string;
  user_id: string;
  type: 'deposit' | 'topup' | 'purchase' | 'refund' | string;
  amount_xaf?: number | null;
  amount?: number | null;
  status: 'pending' | 'completed' | 'successful' | 'failed' | 'expired' | string;
  reference?: string | null;
  fapshi_trans_id?: string | null;
  inventory_id?: string | null;
  platform_name?: string | null;
  tier_label?: string | null;
  buyer_email?: string | null;
  description?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

function resolveTxAmountXaf(tx: TransactionRow): number {
  const raw = tx.amount_xaf !== undefined && tx.amount_xaf !== null ? tx.amount_xaf : tx.amount;
  const num = Number(raw ?? 0);
  return Number.isFinite(num) ? num : 0;
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [activeTab, setActiveTab] = useState<
    'catalog' | 'upload' | 'inventory' | 'finance' | 'users' | 'settings'
  >('catalog');
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [directories, setDirectories] = useState<PlatformDirectory[]>([]);
  const [ageTiers, setAgeTiers] = useState<AgeTier[]>([]);
  const [smsPricing, setSmsPricing] = useState<SmsServicePricingRow[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [users, setUsers] = useState<UserProfileRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [financeFilter, setFinanceFilter] = useState<'all' | 'purchases' | 'deposits'>('all');

  // SMS Service Pricing form & inline edits
  const [smsCountryCode, setSmsCountryCode] = useState('');
  const [smsCountryName, setSmsCountryName] = useState('');
  const [smsServiceCode, setSmsServiceCode] = useState('');
  const [smsServiceName, setSmsServiceName] = useState('');
  const [smsPriceXaf, setSmsPriceXaf] = useState('');
  const [smsIsActive, setSmsIsActive] = useState(true);
  const [savingSms, setSavingSms] = useState(false);
  const [smsPriceDrafts, setSmsPriceDrafts] = useState<Record<string, string>>({});
  const [updatingSmsId, setUpdatingSmsId] = useState<string | null>(null);
  const [deletingSmsId, setDeletingSmsId] = useState<string | null>(null);

  // New platform form
  const [platformName, setPlatformName] = useState('');
  const [platformDesc, setPlatformDesc] = useState('');
  const [platformIconKey, setPlatformIconKey] = useState('');
  const [platformIconUrl, setPlatformIconUrl] = useState('');
  const [platformHasDirs, setPlatformHasDirs] = useState(true);
  const [platformDirectPrice, setPlatformDirectPrice] = useState('');
  const [savingPlatform, setSavingPlatform] = useState(false);
  const [deletingPlatformId, setDeletingPlatformId] = useState<string | null>(null);

  // New directory form (all extra info optional)
  const [dirPlatformId, setDirPlatformId] = useState('');
  const [dirName, setDirName] = useState('');
  const [dirDesc, setDirDesc] = useState('');
  const [dirPriceXaf, setDirPriceXaf] = useState('');
  const [dirNotes, setDirNotes] = useState('');
  const [dirLinkUrl, setDirLinkUrl] = useState('');
  const [dirLinkLabel, setDirLinkLabel] = useState('');
  const [dirImageUrl, setDirImageUrl] = useState('');
  const [dirImageFile, setDirImageFile] = useState<File | null>(null);
  const [savingDir, setSavingDir] = useState(false);
  const [deletingDirId, setDeletingDirId] = useState<string | null>(null);

  // New age tier form
  const [tierPlatformId, setTierPlatformId] = useState('');
  const [tierDirectoryId, setTierDirectoryId] = useState('');
  const [tierLabel, setTierLabel] = useState('');
  const [tierPrice, setTierPrice] = useState('');
  const [tierDesc, setTierDesc] = useState('');
  const [savingTier, setSavingTier] = useState(false);
  const [deletingTierId, setDeletingTierId] = useState<string | null>(null);

  // Upload logins form
  const [uploadPlatformId, setUploadPlatformId] = useState('');
  const [uploadDirectoryId, setUploadDirectoryId] = useState('');
  const [uploadTierId, setUploadTierId] = useState('');
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginNotes, setLoginNotes] = useState('');
  const [uploadingLogins, setUploadingLogins] = useState(false);

  // Suspension reason input per user
  const [suspendReasons, setSuspendReasons] = useState<Record<string, string>>({});
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  // Admin Settings
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [updatingAdminPassword, setUpdatingAdminPassword] = useState(false);
  const [broadcastSubject, setBroadcastSubject] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [sendingBroadcastEmail, setSendingBroadcastEmail] = useState(false);
  const [promoTitle, setPromoTitle] = useState('');
  const [promoMessage, setPromoMessage] = useState('');
  const [sendingPromoNotification, setSendingPromoNotification] = useState(false);

  const fetchAdminTables = useCallback(async () => {
    const [
      { data: platData },
      { data: dirData },
      { data: tierData },
      { data: smsData },
      { data: invData },
      { data: usersData },
      { data: txData },
    ] = await Promise.all([
      supabase.from('platforms').select('*').order('name'),
      supabase.from('platform_directories').select('*').order('sort_order', { ascending: true }),
      supabase.from('age_tiers').select('*').order('price_xaf', { ascending: true }),
      supabase
        .from('sms_service_pricing')
        .select('*')
        .order('country_name', { ascending: true })
        .order('service_name', { ascending: true }),
      supabase
        .from('account_inventory')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(300),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

    const pList = (platData || []) as Platform[];
    const dList = (dirData || []) as PlatformDirectory[];
    const tList = (tierData || []) as AgeTier[];
    const sList = (smsData || []) as SmsServicePricingRow[];

    setPlatforms(pList);
    setDirectories(dList);
    setAgeTiers(tList);
    setSmsPricing(sList);
    setSmsPriceDrafts((prev) => {
      const next: Record<string, string> = {};
      for (const row of sList) {
        next[row.id] = prev[row.id] !== undefined ? prev[row.id] : String(row.retail_price_xaf);
      }
      return next;
    });
    setInventory((invData || []) as InventoryRow[]);
    setUsers(
      ((usersData || []) as UserProfileRow[]).map((u) => ({
        ...u,
        wallet_balance: Number(u.wallet_balance || 0),
      }))
    );
    setTransactions(
      ((txData || []) as TransactionRow[]).map((tx) => ({
        ...tx,
        amount_xaf: resolveTxAmountXaf(tx),
        amount: resolveTxAmountXaf(tx),
      }))
    );

    if (pList.length > 0) {
      setDirPlatformId((prev) => (pList.some((p) => p.id === prev) ? prev : pList[0].id));
      setTierPlatformId((prev) => (pList.some((p) => p.id === prev) ? prev : pList[0].id));
      setUploadPlatformId((prev) => (pList.some((p) => p.id === prev) ? prev : pList[0].id));
    } else {
      setDirPlatformId('');
      setTierPlatformId('');
      setUploadPlatformId('');
    }
  }, [supabase]);

  const verifyAndLoad = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace('/login');
      return;
    }

    const { data: me, error: meError } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .single();

    if (meError || !me) {
      router.replace('/dashboard');
      return;
    }

    if (me.is_suspended) {
      router.replace('/suspended');
      return;
    }

    if (me.role !== 'admin') {
      router.replace('/dashboard');
      return;
    }

    setAuthorized(true);
    await fetchAdminTables();
    setLoading(false);
    setRefreshing(false);
  }, [router, supabase, fetchAdminTables]);

  useEffect(() => {
    void verifyAndLoad();
  }, [verifyAndLoad]);

  useEffect(() => {
    if (!authorized) return;

    const scheduleSync = () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        void fetchAdminTables();
      }, 250);
    };

    const channel = supabase
      .channel('admin-live-finance-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'platforms' }, scheduleSync)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'platform_directories' },
        scheduleSync
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'age_tiers' }, scheduleSync)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'sms_service_pricing' },
        scheduleSync
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sms_number_orders' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'transactions' }, scheduleSync)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleSync)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'account_inventory' },
        scheduleSync
      )
      .subscribe();

    return () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      void supabase.removeChannel(channel);
    };
  }, [authorized, supabase, fetchAdminTables]);

  const dirsForTierPlatform = directories.filter((d) => d.platform_id === tierPlatformId);

  useEffect(() => {
    if (dirsForTierPlatform.length > 0) {
      if (!dirsForTierPlatform.some((d) => d.id === tierDirectoryId)) {
        setTierDirectoryId(dirsForTierPlatform[0].id);
      }
    } else {
      setTierDirectoryId('');
    }
  }, [tierPlatformId, directories, tierDirectoryId, dirsForTierPlatform]);

  const selectedUploadPlatform = platforms.find((p) => p.id === uploadPlatformId) || null;
  const uploadHasDirectories = selectedUploadPlatform?.has_directories !== false;
  const dirsForUploadPlatform = directories.filter((d) => d.platform_id === uploadPlatformId);

  useEffect(() => {
    if (uploadHasDirectories && dirsForUploadPlatform.length > 0) {
      if (!dirsForUploadPlatform.some((d) => d.id === uploadDirectoryId)) {
        setUploadDirectoryId(dirsForUploadPlatform[0].id);
      }
    } else {
      setUploadDirectoryId('');
    }
  }, [uploadPlatformId, uploadHasDirectories, dirsForUploadPlatform, uploadDirectoryId]);

  const tiersForUploadPlatform = ageTiers.filter((t) => {
    if (t.platform_id !== uploadPlatformId) return false;
    if (uploadHasDirectories && uploadDirectoryId) {
      return t.directory_id === uploadDirectoryId;
    }
    return !t.directory_id;
  });

  useEffect(() => {
    if (tiersForUploadPlatform.length > 0) {
      if (!tiersForUploadPlatform.some((t) => t.id === uploadTierId)) {
        setUploadTierId(tiersForUploadPlatform[0].id);
      }
    } else {
      setUploadTierId('');
    }
  }, [uploadPlatformId, uploadDirectoryId, ageTiers, uploadTierId, tiersForUploadPlatform]);

  const clearAlerts = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleManualSync = async () => {
    setRefreshing(true);
    clearAlerts();
    await fetchAdminTables();
    setRefreshing(false);
    setStatusMsg('Catalog, SMS pricing, and financial records synced with client dashboard.');
  };

  const handleSaveSmsService = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    const cleanCountryCode = smsCountryCode.trim().toUpperCase();
    const cleanCountryName = smsCountryName.replace(/\s*\([A-Z]{2,8}\)\s*$/i, '').trim();
    const cleanServiceCode = smsServiceCode.trim().toLowerCase();
    const cleanServiceName = smsServiceName.trim();
    const priceNum = Number(smsPriceXaf);

    if (
      !cleanCountryCode ||
      !cleanCountryName ||
      !cleanServiceCode ||
      !cleanServiceName ||
      !Number.isFinite(priceNum) ||
      priceNum <= 0
    ) {
      setErrorMsg(
        'Enter country code (e.g., US, GB), country name, service code (e.g., whatsapp, telegram), service name, and a valid XAF price.'
      );
      return;
    }

    setSavingSms(true);
    const { error } = await supabase.from('sms_service_pricing').upsert(
      {
        country_code: cleanCountryCode,
        country_name: cleanCountryName,
        service_code: cleanServiceCode,
        service_name: cleanServiceName,
        retail_price_xaf: priceNum,
        is_active: smsIsActive,
      },
      { onConflict: 'country_code,service_code' }
    );
    setSavingSms(false);

    if (error) {
      setErrorMsg(`Failed to save SMS service pricing: ${error.message}`);
      return;
    }

    setSmsServiceCode('');
    setSmsServiceName('');
    setSmsPriceXaf('');
    setSmsIsActive(true);
    setStatusMsg(
      `Saved ${cleanServiceName} (${cleanCountryName}) at ${priceNum.toLocaleString()} XAF for the SMS tab.`
    );
    await fetchAdminTables();
  };

  const handleUpdateSmsPrice = async (row: SmsServicePricingRow) => {
    clearAlerts();
    const nextPrice = Number(smsPriceDrafts[row.id] ?? row.retail_price_xaf);
    if (!Number.isFinite(nextPrice) || nextPrice <= 0) {
      setErrorMsg(`Enter a valid XAF price for ${row.service_name} (${row.country_name}).`);
      return;
    }

    setUpdatingSmsId(row.id);
    const { error } = await supabase
      .from('sms_service_pricing')
      .update({ retail_price_xaf: nextPrice })
      .eq('id', row.id);
    setUpdatingSmsId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setStatusMsg(
      `Updated ${row.service_name} (${row.country_name}) to ${nextPrice.toLocaleString()} XAF.`
    );
    await fetchAdminTables();
  };

  const handleToggleSmsActive = async (row: SmsServicePricingRow) => {
    clearAlerts();
    setUpdatingSmsId(row.id);
    const { error } = await supabase
      .from('sms_service_pricing')
      .update({ is_active: !row.is_active })
      .eq('id', row.id);
    setUpdatingSmsId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setStatusMsg(
      `${!row.is_active ? 'Enabled' : 'Disabled'} ${row.service_name} for ${row.country_name}.`
    );
    await fetchAdminTables();
  };

  const handleDeleteSmsService = async (row: SmsServicePricingRow) => {
    clearAlerts();
    setDeletingSmsId(row.id);
    const { error } = await supabase.from('sms_service_pricing').delete().eq('id', row.id);
    setDeletingSmsId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setStatusMsg(`Removed ${row.service_name} (${row.country_name}) from SMS pricing.`);
    await fetchAdminTables();
  };

  const handleAddPlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    if (!platformName.trim()) return;

    const directPriceNum = Number(platformDirectPrice);
    if (
      !platformHasDirs &&
      platformDirectPrice.trim() &&
      (!Number.isFinite(directPriceNum) || directPriceNum <= 0)
    ) {
      setErrorMsg('Enter a valid XAF direct price or leave it blank.');
      return;
    }

    setSavingPlatform(true);
    const { error } = await supabase.from('platforms').insert({
      name: platformName.trim(),
      description: platformDesc.trim() || null,
      icon_key: platformIconKey || null,
      icon_url: platformIconUrl.trim() || null,
      has_directories: platformHasDirs,
      direct_price_xaf: !platformHasDirs && platformDirectPrice.trim() ? directPriceNum : null,
      is_active: true,
    });
    setSavingPlatform(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setPlatformName('');
    setPlatformDesc('');
    setPlatformIconKey('');
    setPlatformIconUrl('');
    setPlatformHasDirs(true);
    setPlatformDirectPrice('');
    setStatusMsg('Platform added successfully.');
    await fetchAdminTables();
  };

  const handleTogglePlatformActive = async (platform: Platform) => {
    clearAlerts();
    const { error } = await supabase
      .from('platforms')
      .update({ is_active: !platform.is_active })
      .eq('id', platform.id);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setStatusMsg(`Updated ${platform.name} visibility.`);
    await fetchAdminTables();
  };

  const handleDeletePlatform = async (platform: Platform) => {
    clearAlerts();
    const confirmed = window.confirm(
      `Delete platform "${platform.name}"?\n\nAll directories, age tiers, and unsold inventory under "${platform.name}" will be deleted automatically, while historical purchase & payment records remain preserved.`
    );
    if (!confirmed) return;

    setDeletingPlatformId(platform.id);
    const { error } = await supabase.from('platforms').delete().eq('id', platform.id);
    setDeletingPlatformId(null);

    if (error) {
      setErrorMsg(`Could not delete "${platform.name}": ${error.message}`);
      return;
    }

    setStatusMsg(`Deleted "${platform.name}". Historical purchase records remain intact.`);
    await fetchAdminTables();
  };

  const handleAddDirectory = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    if (!dirPlatformId || !dirName.trim()) {
      setErrorMsg('Please choose a platform and enter a directory name.');
      return;
    }

    const parsedDirPrice = dirPriceXaf.trim() ? Number(dirPriceXaf) : null;
    if (parsedDirPrice !== null && (!Number.isFinite(parsedDirPrice) || parsedDirPrice <= 0)) {
      setErrorMsg('Enter a valid XAF price for this directory or leave it blank.');
      return;
    }

    setSavingDir(true);
    try {
      let resolvedImageUrl: string | null = dirImageUrl.trim() || null;

      if (dirImageFile) {
        const ext = dirImageFile.name.split('.').pop()?.toLowerCase() || 'png';
        const safeName = `${dirPlatformId}/${Date.now()}-${Math.random()
          .toString(36)
          .slice(2, 8)}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from('directory-media')
          .upload(safeName, dirImageFile, {
            cacheControl: '3600',
            upsert: false,
          });

        if (uploadErr) {
          setErrorMsg(`Image upload failed: ${uploadErr.message}`);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from('directory-media')
          .getPublicUrl(safeName);

        resolvedImageUrl = publicUrlData?.publicUrl || null;
      }

      const cleanedLink = dirLinkUrl.trim() || null;
      const cleanedLinkLabel = cleanedLink ? dirLinkLabel.trim() || null : null;

      const { error } = await supabase.from('platform_directories').insert({
        platform_id: dirPlatformId,
        name: dirName.trim(),
        description: dirDesc.trim() || null,
        price_xaf: parsedDirPrice,
        notes: dirNotes.trim() || null,
        link_url: cleanedLink,
        link_label: cleanedLinkLabel,
        image_url: resolvedImageUrl,
        sort_order: directories.filter((d) => d.platform_id === dirPlatformId).length,
        is_active: true,
      });

      if (error) {
        setErrorMsg(error.message);
        return;
      }

      setDirName('');
      setDirDesc('');
      setDirPriceXaf('');
      setDirNotes('');
      setDirLinkUrl('');
      setDirLinkLabel('');
      setDirImageUrl('');
      setDirImageFile(null);
      setStatusMsg('Directory added.');
      await fetchAdminTables();
    } finally {
      setSavingDir(false);
    }
  };

  const handleDeleteDirectory = async (dir: PlatformDirectory) => {
    clearAlerts();
    setDeletingDirId(dir.id);
    const { error } = await supabase.from('platform_directories').delete().eq('id', dir.id);
    setDeletingDirId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setStatusMsg(`Deleted directory "${dir.name}".`);
    await fetchAdminTables();
  };

  const handleAddAgeTier = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    const price = Number(tierPrice);
    if (!tierPlatformId || !tierLabel.trim() || !Number.isFinite(price) || price <= 0) {
      setErrorMsg('Please select a platform, enter an age label, and set a valid XAF price.');
      return;
    }

    setSavingTier(true);
    const { error } = await supabase.from('age_tiers').insert({
      platform_id: tierPlatformId,
      directory_id: tierDirectoryId || null,
      label: tierLabel.trim(),
      price_xaf: price,
      description: tierDesc.trim() || null,
    });
    setSavingTier(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setTierLabel('');
    setTierPrice('');
    setTierDesc('');
    setStatusMsg('Account age tier added.');
    await fetchAdminTables();
  };

  const handleDeleteAgeTier = async (tier: AgeTier, platformNameLabel: string) => {
    clearAlerts();
    const confirmed = window.confirm(
      `Delete age tier "${tier.label}" under ${platformNameLabel}? Unsold inventory in this tier will be removed, while past purchase records stay preserved.`
    );
    if (!confirmed) return;

    setDeletingTierId(tier.id);
    const { error } = await supabase.from('age_tiers').delete().eq('id', tier.id);
    setDeletingTierId(null);

    if (error) {
      setErrorMsg(`Could not delete age tier "${tier.label}": ${error.message}`);
      return;
    }

    setStatusMsg(`Deleted age tier "${tier.label}".`);
    await fetchAdminTables();
  };

  const handleUploadLogins = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    const cleanIdentifier = loginIdentifier.trim();
    const cleanPassword = loginPassword.trim();
    const cleanNotes = loginNotes.trim();

    if (!uploadPlatformId) {
      setErrorMsg('Select a platform first.');
      return;
    }

    if (uploadHasDirectories && tiersForUploadPlatform.length > 0 && !uploadTierId) {
      setErrorMsg('Select an account age tier first.');
      return;
    }

    if (!cleanIdentifier || !cleanPassword) {
      setErrorMsg('Please enter both Phone Number or Username and Password.');
      return;
    }

    const credentialsPayload: Record<string, string> = {
      username: cleanIdentifier,
      password: cleanPassword,
    };
    if (cleanNotes) {
      credentialsPayload.notes = cleanNotes;
    }

    setUploadingLogins(true);
    const { error } = await supabase.from('account_inventory').insert({
      platform_id: uploadPlatformId,
      directory_id: uploadHasDirectories && uploadDirectoryId ? uploadDirectoryId : null,
      age_tier_id: tiersForUploadPlatform.length > 0 ? uploadTierId || null : null,
      status: 'available',
      credentials: credentialsPayload,
    });
    setUploadingLogins(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setLoginIdentifier('');
    setLoginPassword('');
    setLoginNotes('');
    setStatusMsg('Uploaded 1 login account into available stock.');
    await fetchAdminTables();
  };

  const handleToggleSuspension = async (targetUser: UserProfileRow) => {
    clearAlerts();
    setTogglingUserId(targetUser.id);

    const nextSuspendedState = !targetUser.is_suspended;
    const reason = suspendReasons[targetUser.id] || '';

    const { error } = await supabase.rpc('admin_set_user_suspension', {
      p_target_user_id: targetUser.id,
      p_is_suspended: nextSuspendedState,
      p_reason: nextSuspendedState ? reason : null,
    });

    setTogglingUserId(null);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setStatusMsg(
      nextSuspendedState ? `Suspended ${targetUser.email}.` : `Reactivated ${targetUser.email}.`
    );
    await fetchAdminTables();
  };

  const handleAdminPasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    if (adminNewPassword.length < 6) {
      setErrorMsg('New admin password must be at least 6 characters.');
      return;
    }

    if (adminNewPassword !== adminConfirmPassword) {
      setErrorMsg('New admin password and confirm password do not match.');
      return;
    }

    setUpdatingAdminPassword(true);
    const { error } = await supabase.auth.updateUser({
      password: adminNewPassword,
    });
    setUpdatingAdminPassword(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setAdminNewPassword('');
    setAdminConfirmPassword('');
    setStatusMsg('Admin password updated successfully.');
  };

  const handleSendBroadcastEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    if (!broadcastSubject.trim() || !broadcastBody.trim()) {
      setErrorMsg('Please provide both an email subject and message.');
      return;
    }

    const clientEmails = Array.from(
      new Set(
        users
          .filter((u) => u.role !== 'admin' && Boolean(u.email))
          .map((u) => u.email.trim())
      )
    );

    if (clientEmails.length === 0) {
      setErrorMsg('No registered client emails found.');
      return;
    }

    setSendingBroadcastEmail(true);
    try {
      const res = await fetch('/api/admin/broadcast-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipients: clientEmails,
          subject: broadcastSubject.trim(),
          message: broadcastBody.trim(),
        }),
      });

      const rawText = await res.text();
      let data: { message?: string } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { message: rawText || `Request failed (${res.status})` };
      }

      if (!res.ok) {
        setErrorMsg(data.message || `Failed to send broadcast email (${res.status}).`);
        return;
      }

      setBroadcastSubject('');
      setBroadcastBody('');
      setStatusMsg(
        data.message || `General email sent to ${clientEmails.length} registered client(s).`
      );
    } catch (err) {
      const detail =
        err instanceof Error ? err.message : 'Network error while sending broadcast email.';
      setErrorMsg(detail);
    } finally {
      setSendingBroadcastEmail(false);
    }
  };

  const handleSendPromotionNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    if (!promoTitle.trim() || !promoMessage.trim()) {
      setErrorMsg('Please enter a promotion title and message.');
      return;
    }

    setSendingPromoNotification(true);
    const { error } = await supabase.from('admin_notifications').insert({
      title: promoTitle.trim(),
      message: promoMessage.trim(),
      category: 'promotion',
    });
    setSendingPromoNotification(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setPromoTitle('');
    setPromoMessage('');
    setStatusMsg('Promotion notification pushed to all client dashboards.');
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace('/login');
    router.refresh();
  };

  if (loading || !authorized) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-300 flex items-center justify-center gap-2 px-4">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-400 shrink-0" />
        <span className="text-sm">Verifying admin access...</span>
      </div>
    );
  }

  const platformMap = Object.fromEntries(platforms.map((p) => [p.id, p.name]));
  const dirMap = Object.fromEntries(directories.map((d) => [d.id, d.name]));
  const tierMap = Object.fromEntries(ageTiers.map((t) => [t.id, t.label]));
  const userEmailMap = Object.fromEntries(users.map((u) => [u.id, u.email]));

  const resolvePurchaseLabel = (tx: TransactionRow) => {
    const meta = (tx.metadata || {}) as Record<string, unknown>;
    const directLabel = typeof meta.item_label === 'string' ? meta.item_label.trim() : '';
    if (directLabel) return directLabel;

    const invId =
      tx.inventory_id || (typeof meta.inventory_id === 'string' ? meta.inventory_id : '');
    const matchedInv =
      inventory.find((i) => i.id === invId) ||
      inventory.find((i) => {
        if (i.status !== 'sold' || !i.purchased_at || !tx.created_at) return false;
        return (
          Math.abs(new Date(i.purchased_at).getTime() - new Date(tx.created_at).getTime()) < 15000
        );
      });

    const platName =
      (typeof meta.platform_name === 'string' && meta.platform_name.trim()) ||
      tx.platform_name ||
      (typeof meta.platform_id === 'string' && platformMap[meta.platform_id]) ||
      (matchedInv && platformMap[matchedInv.platform_id]) ||
      '';

    const dirName =
      (typeof meta.directory_name === 'string' && meta.directory_name.trim()) ||
      (typeof meta.directory_id === 'string' && dirMap[meta.directory_id]) ||
      (matchedInv?.directory_id && dirMap[matchedInv.directory_id]) ||
      '';

    const tierLabel =
      (typeof meta.tier_label === 'string' && meta.tier_label.trim()) ||
      tx.tier_label ||
      (typeof meta.tier_id === 'string' && tierMap[meta.tier_id]) ||
      (matchedInv?.age_tier_id && tierMap[matchedInv.age_tier_id]) ||
      '';

    return (
      [platName, dirName, tierLabel].filter(Boolean).join(' • ') ||
      tx.description ||
      'Account Purchase'
    );
  };

  const availableCount = inventory.filter((i) => i.status === 'available').length;
  const soldCount = inventory.filter((i) => i.status === 'sold').length;
  const activeSmsCount = smsPricing.filter((s) => s.is_active).length;

  const isSuccessStatus = (s: string) =>
    ['completed', 'successful', 'paid'].includes((s || '').toLowerCase());
  const isDepositType = (t: string) =>
    ['deposit', 'topup', 'top_up', 'fapshi_topup'].includes((t || '').toLowerCase());
  const isPurchaseType = (t: string) =>
    ['purchase', 'order', 'buy'].includes((t || '').toLowerCase());
  const isRefundType = (t: string) => (t || '').toLowerCase() === 'refund';

  const totalDepositsXaf = transactions
    .filter((tx) => isDepositType(tx.type) && isSuccessStatus(tx.status))
    .reduce((sum, tx) => sum + Math.abs(resolveTxAmountXaf(tx)), 0);

  const totalPurchasesXaf = transactions
    .filter((tx) => isPurchaseType(tx.type) && isSuccessStatus(tx.status))
    .reduce((sum, tx) => sum + Math.abs(resolveTxAmountXaf(tx)), 0);

  const totalClientWalletLiabilityXaf = users
    .filter((u) => u.role === 'client')
    .reduce((sum, u) => sum + Number(u.wallet_balance || 0), 0);

  const filteredTransactions = transactions.filter((tx) => {
    if (financeFilter === 'purchases') return isPurchaseType(tx.type);
    if (financeFilter === 'deposits') return isDepositType(tx.type) || isRefundType(tx.type);
    return true;
  });

  const adminTabs = [
    { id: 'catalog', label: 'Catalog & SMS Pricing', shortLabel: 'Catalog', icon: Layers },
    { id: 'upload', label: 'Upload Logins', shortLabel: 'Upload', icon: KeyRound },
    { id: 'inventory', label: 'Inventory', shortLabel: 'Stock', icon: PackageCheck },
    { id: 'finance', label: 'Finance & Purchase Reports', shortLabel: 'Finance', icon: Wallet },
    { id: 'users', label: 'Users & Suspension', shortLabel: 'Users', icon: Users },
    { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 overflow-x-hidden">
      <header className="border-b border-slate-800 bg-slate-900/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 font-bold text-base sm:text-lg min-w-0">
            <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400 shrink-0" />
            <span className="truncate">Social Vault</span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 shrink-0">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-emerald-400 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Sync Finance</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 sm:gap-4">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-w-0">
            <div className="text-xs text-slate-400">Fapshi Deposits Paid</div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-400 mt-1 break-words">
              {totalDepositsXaf.toLocaleString()} XAF
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-w-0">
            <div className="text-xs text-slate-400">Account Sales Revenue</div>
            <div className="text-lg sm:text-xl font-extrabold text-sky-400 mt-1 break-words">
              {totalPurchasesXaf.toLocaleString()} XAF
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-w-0">
            <div className="text-xs text-slate-400">Unspent Client Wallets</div>
            <div className="text-lg sm:text-xl font-extrabold text-amber-300 mt-1 break-words">
              {totalClientWalletLiabilityXaf.toLocaleString()} XAF
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-w-0">
            <div className="text-xs text-slate-400">Available / Sold Stock</div>
            <div className="text-lg sm:text-xl font-extrabold text-white mt-1">
              {availableCount}{' '}
              <span className="text-xs font-normal text-slate-400">/ {soldCount}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-w-0">
            <div className="text-xs text-slate-400">Active SMS Services</div>
            <div className="text-lg sm:text-xl font-extrabold text-emerald-300 mt-1">
              {activeSmsCount}{' '}
              <span className="text-xs font-normal text-slate-400">/ {smsPricing.length}</span>
            </div>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 min-w-0">
            <div className="text-xs text-slate-400">Platforms / Users</div>
            <div className="text-lg sm:text-xl font-extrabold text-white mt-1">
              {platforms.length}{' '}
              <span className="text-xs font-normal text-slate-400">/ {users.length}</span>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs sm:text-sm break-words">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm break-words">
            {statusMsg}
          </div>
        )}

        <div className="grid grid-cols-3 gap-2.5 sm:flex sm:items-center sm:flex-wrap sm:gap-2 pb-3 border-b border-slate-800">
          {adminTabs.map(({ id, label, shortLabel, icon: Icon }) => {
            const isSelected = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 p-3 sm:px-4 sm:py-2.5 rounded-2xl sm:rounded-xl text-xs sm:text-sm font-semibold transition cursor-pointer min-h-[72px] sm:min-h-0 text-center ${
                  isSelected
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                }`}
              >
                <Icon className="w-5 h-5 sm:w-4 sm:h-4 shrink-0" />
                <span className="sm:hidden leading-tight">{shortLabel}</span>
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        {activeTab === 'catalog' && (
          <div className="space-y-6">
            {/* Virtual SMS Numbers Country & Service Pricing */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    Virtual SMS Numbers — Countries, Services &amp; XAF Prices
                  </h2>
                </div>
                <span className="text-xs text-slate-400">
                  Feeds client dashboard <strong className="text-emerald-400">SMS</strong> tab (
                  <code className="text-slate-300">sms_service_pricing</code>)
                </span>
              </div>

              <form onSubmit={handleSaveSmsService} className="space-y-3">
                <SmsServiceSelector
                  countryCode={smsCountryCode}
                  countryName={smsCountryName}
                  serviceCode={smsServiceCode}
                  serviceName={smsServiceName}
                  onChangeCountry={(code, name) => {
                    setSmsCountryCode(code);
                    setSmsCountryName(name);
                  }}
                  onChangeService={(code, name) => {
                    setSmsServiceCode(code);
                    setSmsServiceName(name);
                  }}
                />

                <div className="max-w-xs">
                  <label className="block text-xs text-slate-400 mb-1">Price (XAF)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder="e.g., 2500"
                    value={smsPriceXaf}
                    onChange={(e) => setSmsPriceXaf(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smsIsActive}
                      onChange={(e) => setSmsIsActive(e.target.checked)}
                      className="rounded border-slate-700 bg-slate-950 text-emerald-500"
                    />
                    <span>Active &amp; visible to clients on the SMS tab</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingSms}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    {savingSms ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Plus className="w-4 h-4" />
                    )}
                    <span>{savingSms ? 'Saving...' : 'Add / Update SMS Service'}</span>
                  </button>
                </div>
              </form>

              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-400">
                  Configured SMS Services ({smsPricing.length})
                </div>
                {smsPricing.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No SMS countries or services configured yet. Add one above to make it appear on the client SMS tab.
                  </p>
                ) : (
                  smsPricing.map((row) => (
                    <div
                      key={row.id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-950 border border-slate-800/90 px-3.5 py-2.5 rounded-xl text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-emerald-400 mr-2">
                          {row.country_name} ({row.country_code})
                        </span>
                        <span className="font-bold text-white">{row.service_name}</span>
                        <span className="ml-2 font-mono text-[11px] text-slate-400">
                          [{row.service_code}]
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-end gap-2 shrink-0">
                        <input
                          type="number"
                          min={1}
                          value={smsPriceDrafts[row.id] ?? String(row.retail_price_xaf)}
                          onChange={(e) =>
                            setSmsPriceDrafts((prev) => ({ ...prev, [row.id]: e.target.value }))
                          }
                          className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-semibold text-xs"
                        />
                        <button
                          type="button"
                          disabled={updatingSmsId === row.id}
                          onClick={() => void handleUpdateSmsPrice(row)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold cursor-pointer"
                        >
                          Save Price
                        </button>
                        <button
                          type="button"
                          disabled={updatingSmsId === row.id}
                          onClick={() => void handleToggleSmsActive(row)}
                          className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                            row.is_active
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {row.is_active ? 'Active' : 'Inactive'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingSmsId === row.id}
                          onClick={() => void handleDeleteSmsService(row)}
                          title={`Delete ${row.service_name} (${row.country_name})`}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 disabled:opacity-50 cursor-pointer"
                        >
                          {deletingSmsId === row.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
              {/* Create Main Platform */}
              <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    Add Platform (Buy Logins)
                  </h2>
                  <PlatformIcon
                    name={platformName || 'App'}
                    iconKey={platformIconKey}
                    iconUrl={platformIconUrl}
                    size="sm"
                  />
                </div>

                <form onSubmit={handleAddPlatform} className="space-y-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Platform / App Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Facebook, Instagram, TikTok, Express VPN"
                      value={platformName}
                      onChange={(e) => setPlatformName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Brand Icon Preset</label>
                      <select
                        value={platformIconKey}
                        onChange={(e) => setPlatformIconKey(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      >
                        <option value="">Auto-match from name</option>
                        {PLATFORM_ICON_PRESETS.map((preset) => (
                          <option key={preset.key} value={preset.key}>
                            {preset.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Custom Icon URL (Optional)
                      </label>
                      <input
                        type="text"
                        placeholder="https://.../icon.png"
                        value={platformIconUrl}
                        onChange={(e) => setPlatformIconUrl(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-400 mb-1">
                      Short Description (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g., Verified access, clean history"
                      value={platformDesc}
                      onChange={(e) => setPlatformDesc(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={platformHasDirs}
                        onChange={(e) => setPlatformHasDirs(e.target.checked)}
                        className="rounded border-slate-700 bg-slate-950 text-emerald-500"
                      />
                      <span>Uses Directories &amp; Age Tiers</span>
                    </label>

                    {!platformHasDirs && (
                      <input
                        type="number"
                        min={1}
                        placeholder="Direct Price (XAF)"
                        value={platformDirectPrice}
                        onChange={(e) => setPlatformDirectPrice(e.target.value)}
                        className="w-full sm:w-40 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                      />
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savingPlatform}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{savingPlatform ? 'Saving...' : 'Add Platform'}</span>
                  </button>
                </form>

                <div className="pt-4 border-t border-slate-800 space-y-2">
                  <div className="text-xs font-semibold text-slate-400">
                    Main Platforms ({platforms.length}) — Toggle visibility anytime
                  </div>
                  {platforms.length === 0 ? (
                    <p className="text-xs text-slate-500 py-2">No platforms added yet.</p>
                  ) : (
                    platforms.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800/90 px-3.5 py-2.5 rounded-xl text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PlatformIcon
                            name={p.name}
                            iconKey={p.icon_key}
                            iconUrl={p.icon_url}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <span className="font-bold text-white break-words">{p.name}</span>
                            {p.has_directories === false && (
                              <span className="ml-2 text-[11px] text-amber-300">
                                Direct
                                {p.direct_price_xaf
                                  ? ` • ${Number(p.direct_price_xaf).toLocaleString()} XAF`
                                  : ''}
                              </span>
                            )}
                            {p.description && (
                              <span className="text-slate-400 block break-words">{p.description}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleTogglePlatformActive(p)}
                            className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                              p.is_active
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {p.is_active ? 'Visible' : 'Hidden'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingPlatformId === p.id}
                            onClick={() => void handleDeletePlatform(p)}
                            title={`Delete ${p.name} and everything under it`}
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingPlatformId === p.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Manage Directories & Age Tiers */}
              <div className="space-y-6 min-w-0">
                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4">
                  <h2 className="text-sm sm:text-base font-bold text-white">Add Platform Directory</h2>
                  <p className="text-xs text-slate-400">
                    If a directory has no age tiers, set its Price (XAF) here so clients see that price directly at checkout without age-tier selection. Notes, clickable links, and images are all optional.
                  </p>

                  <form onSubmit={handleAddDirectory} className="space-y-3">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Platform</label>
                      <select
                        value={dirPlatformId}
                        onChange={(e) => setDirPlatformId(e.target.value)}
                        disabled={platforms.length === 0}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white disabled:opacity-50"
                      >
                        {platforms.length === 0 ? (
                          <option value="">Add a platform first</option>
                        ) : (
                          platforms.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Directory Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g., Accounts, Pages, Groups"
                          value={dirName}
                          onChange={(e) => setDirName(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Price (XAF, Optional)
                        </label>
                        <input
                          type="number"
                          min={1}
                          placeholder="e.g., 2500"
                          value={dirPriceXaf}
                          onChange={(e) => setDirPriceXaf(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Short Subtitle (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Aged profiles"
                          value={dirDesc}
                          onChange={(e) => setDirDesc(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Directory Notes for Clients (Optional)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="e.g., Guidelines, delivery details, or usage notes shown under this directory"
                        value={dirNotes}
                        onChange={(e) => setDirNotes(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Clickable Link (Optional — WhatsApp, FB Group/Page/Account, etc.)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., https://wa.me/237..., facebook.com/groups/..., or prime.com"
                          value={dirLinkUrl}
                          onChange={(e) => setDirLinkUrl(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Link Button Text (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., Chat on WhatsApp / View Group"
                          value={dirLinkLabel}
                          onChange={(e) => setDirLinkLabel(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Upload Image (Optional)
                        </label>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setDirImageFile(e.target.files?.[0] || null)}
                          className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-emerald-400 hover:file:bg-slate-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Or Image URL (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="https://.../preview.png"
                          value={dirImageUrl}
                          onChange={(e) => setDirImageUrl(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={savingDir || platforms.length === 0}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{savingDir ? 'Saving...' : 'Add Directory'}</span>
                    </button>
                  </form>

                  {directories.length > 0 && (
                    <div className="pt-3 border-t border-slate-800 space-y-2">
                      <div className="text-xs font-semibold text-slate-400">
                        Directories ({directories.length})
                      </div>
                      {directories.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between gap-2 bg-slate-950 border border-slate-800/90 px-3 py-2 rounded-xl text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-emerald-400 mr-2">
                              {platformMap[d.platform_id] || 'Platform'}
                            </span>
                            <span className="font-bold text-white">{d.name}</span>
                            {typeof d.price_xaf === 'number' && d.price_xaf > 0 && (
                              <span className="ml-2 text-[11px] text-emerald-300 font-semibold">
                                {Number(d.price_xaf).toLocaleString()} XAF
                              </span>
                            )}
                            {(d.notes || d.link_url || d.image_url) && (
                              <span className="ml-2 text-[11px] text-amber-300">
                                [Has extra info]
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={deletingDirId === d.id}
                            onClick={() => void handleDeleteDirectory(d)}
                            className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4">
                  <h2 className="text-sm sm:text-base font-bold text-white">
                    Add Account Age &amp; Price (XAF)
                  </h2>
                  <form onSubmit={handleAddAgeTier} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Platform</label>
                        <select
                          value={tierPlatformId}
                          onChange={(e) => setTierPlatformId(e.target.value)}
                          disabled={platforms.length === 0}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white disabled:opacity-50"
                        >
                          {platforms.length === 0 ? (
                            <option value="">Add a platform first</option>
                          ) : (
                            platforms.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Directory (Optional)
                        </label>
                        <select
                          value={tierDirectoryId}
                          onChange={(e) => setTierDirectoryId(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        >
                          <option value="">All Directories / Platform-wide</option>
                          {dirsForTierPlatform.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Age Label</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g., 6 Months Old, 3 years old"
                          value={tierLabel}
                          onChange={(e) => setTierLabel(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Price (XAF)</label>
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="e.g., 1800"
                          value={tierPrice}
                          onChange={(e) => setTierPrice(e.target.value)}
                          className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Notes (Optional)</label>
                      <input
                        type="text"
                        placeholder="e.g., Clean account ready for immediate delivery"
                        value={tierDesc}
                        onChange={(e) => setTierDesc(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingTier || platforms.length === 0}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{savingTier ? 'Saving...' : 'Add Age Tier'}</span>
                    </button>
                  </form>

                  <div className="pt-4 border-t border-slate-800 space-y-2">
                    <div className="text-xs font-semibold text-slate-400">
                      Configured Age Tiers ({ageTiers.length})
                    </div>
                    {ageTiers.length === 0 ? (
                      <p className="text-xs text-slate-500 py-2">No age tiers configured yet.</p>
                    ) : (
                      ageTiers.map((t) => {
                        const pName = platformMap[t.platform_id] || 'Platform';
                        const dName = t.directory_id ? dirMap[t.directory_id] : null;
                        return (
                          <div
                            key={t.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950 border border-slate-800/90 px-3.5 py-2.5 rounded-xl text-xs"
                          >
                            <div className="min-w-0">
                              <span className="font-semibold text-emerald-400 mr-2">{pName}</span>
                              {dName && <span className="text-slate-400 mr-2">[{dName}]</span>}
                              <span className="font-bold text-white break-words">{t.label}</span>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                              <span className="font-bold text-white whitespace-nowrap">
                                {Number(t.price_xaf).toLocaleString()} XAF
                              </span>
                              <button
                                type="button"
                                disabled={deletingTierId === t.id}
                                onClick={() => void handleDeleteAgeTier(t, pName)}
                                title={`Delete ${t.label}`}
                                className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 disabled:opacity-50 cursor-pointer"
                              >
                                {deletingTierId === t.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 max-w-2xl space-y-4">
            <h2 className="text-sm sm:text-base font-bold text-white">Upload Account Login</h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Select the platform and directory. Account Age Tier only appears when that directory has age tiers configured—otherwise it uploads directly for that directory.
            </p>

            <form onSubmit={handleUploadLogins} className="space-y-4">
              <div
                className={`grid grid-cols-1 ${
                  uploadHasDirectories && tiersForUploadPlatform.length > 0
                    ? 'sm:grid-cols-3'
                    : 'sm:grid-cols-2'
                } gap-4`}
              >
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Platform</label>
                  <select
                    value={uploadPlatformId}
                    onChange={(e) => setUploadPlatformId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  >
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-slate-400 mb-1">Directory</label>
                  <select
                    value={uploadDirectoryId}
                    onChange={(e) => setUploadDirectoryId(e.target.value)}
                    disabled={!uploadHasDirectories || dirsForUploadPlatform.length === 0}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white disabled:opacity-50"
                  >
                    {!uploadHasDirectories ? (
                      <option value="">Direct Platform (No Directory)</option>
                    ) : dirsForUploadPlatform.length === 0 ? (
                      <option value="">No directories</option>
                    ) : (
                      dirsForUploadPlatform.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {uploadHasDirectories && tiersForUploadPlatform.length > 0 && (
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Account Age Tier</label>
                    <select
                      value={uploadTierId}
                      onChange={(e) => setUploadTierId(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    >
                      {tiersForUploadPlatform.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label} ({Number(t.price_xaf).toLocaleString()} XAF)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Phone Number or Username
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 650739106 or account_username"
                  value={loginIdentifier}
                  onChange={(e) => setLoginIdentifier(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Password</label>
                <input
                  type="text"
                  required
                  placeholder="Enter account password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Extra Notes for This Login (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g., 2FA backup code: 849201, created in Cameroon, recovery email included"
                  value={loginNotes}
                  onChange={(e) => setLoginNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={uploadingLogins || !uploadPlatformId}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer"
              >
                {uploadingLogins && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{uploadingLogins ? 'Uploading...' : 'Upload Login to Stock'}</span>
              </button>
            </form>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800">
              <h2 className="text-sm sm:text-base font-bold text-white">
                Inventory Status (Available vs. Sold)
              </h2>
            </div>
            <div className="divide-y divide-slate-800/80">
              {inventory.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">No inventory items yet.</div>
              ) : (
                inventory.map((item) => (
                  <div
                    key={item.id}
                    className="px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 break-words space-y-1">
                      <div>
                        <span className="font-bold text-white">
                          {platformMap[item.platform_id] || 'Platform'}
                        </span>
                        {item.directory_id && (
                          <>
                            <span className="mx-2 text-slate-500">&bull;</span>
                            <span className="text-slate-300">
                              {dirMap[item.directory_id] || 'Directory'}
                            </span>
                          </>
                        )}
                        {item.age_tier_id && (
                          <>
                            <span className="mx-2 text-slate-500">&bull;</span>
                            <span className="text-emerald-400 font-semibold">
                              {tierMap[item.age_tier_id] || 'Tier'}
                            </span>
                          </>
                        )}
                        <span className="mx-2 text-slate-500">&bull;</span>
                        <span className="font-mono text-slate-300 break-all">
                          {item.credentials?.username || '—'}
                        </span>
                      </div>
                      {item.credentials?.notes && (
                        <div className="text-[11px] text-amber-300/90 break-words">
                          Note: {item.credentials.notes}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      {item.status === 'sold' ? (
                        <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 font-semibold break-all">
                          Sold ({userEmailMap[item.buyer_id || ''] || item.buyer_id?.slice(0, 8)})
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                          Available
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'finance' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-bold text-white">
                  Synced Client Payments, SMS Refunds &amp; Permanent Purchase History
                </h2>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Every Fapshi wallet top-up, SMS refund, and account purchase reflects here in real time and remains archived even if a platform is deleted.
                </p>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs overflow-x-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setFinanceFilter('all')}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                    financeFilter === 'all'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  All ({transactions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFinanceFilter('purchases')}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                    financeFilter === 'purchases'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Purchases
                </button>
                <button
                  type="button"
                  onClick={() => setFinanceFilter('deposits')}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer whitespace-nowrap ${
                    financeFilter === 'deposits'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Top-Ups &amp; Refunds
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-800/80">
              {filteredTransactions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">
                  No financial records found for this filter.
                </div>
              ) : (
                filteredTransactions.map((tx) => {
                  const isPurchase = isPurchaseType(tx.type);
                  const isRefund = isRefundType(tx.type);
                  const success = isSuccessStatus(tx.status);
                  const email = tx.buyer_email || userEmailMap[tx.user_id] || tx.user_id;
                  const txAmount = Math.abs(resolveTxAmountXaf(tx));
                  const itemLabel = isPurchase
                    ? resolvePurchaseLabel(tx)
                    : isRefund
                      ? tx.description || 'SMS Order Refund'
                      : tx.description ||
                        `Fapshi Wallet Top-Up${tx.fapshi_trans_id ? ` (${tx.fapshi_trans_id})` : ''}`;

                  return (
                    <div
                      key={tx.id}
                      className="px-4 sm:px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold uppercase text-[10px] shrink-0 ${
                              isPurchase
                                ? 'bg-sky-500/15 text-sky-300'
                                : isRefund
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {isPurchase ? 'Purchase' : isRefund ? 'SMS Refund' : 'Fapshi Deposit'}
                          </span>
                          <span className="font-bold text-white break-all">{email}</span>
                          <span className="text-slate-500 hidden sm:inline">&bull;</span>
                          <span className="text-slate-300 break-words">{itemLabel}</span>
                        </div>
                        <div className="text-slate-500 break-all">
                          {new Date(tx.created_at).toLocaleString()}
                          {tx.reference && <span className="ml-2 font-mono">Ref: {tx.reference}</span>}
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <span
                          className={`text-sm font-extrabold whitespace-nowrap ${
                            isPurchase
                              ? 'text-sky-400'
                              : isRefund
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {txAmount.toLocaleString()} XAF
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold capitalize whitespace-nowrap ${
                            success
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : tx.status === 'pending'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-red-500/15 text-red-400'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-800">
              <h2 className="text-sm sm:text-base font-bold text-white">
                User Accounts &mdash; Suspend or Activate
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Suspended users are blocked from signing in to dashboards or purchasing accounts until reactivated.
              </p>
            </div>

            <div className="divide-y divide-slate-800/80">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white text-xs sm:text-sm break-all">
                        {u.email}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 uppercase text-[10px] font-semibold shrink-0">
                        {u.role}
                      </span>
                      {u.is_suspended ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-400 font-semibold shrink-0">
                          Suspended
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400 break-words">
                      Wallet:{' '}
                      <strong className="text-white">{u.wallet_balance.toLocaleString()} XAF</strong>
                      {u.suspended_reason && (
                        <span className="block sm:inline sm:ml-3 text-red-300">
                          Reason: {u.suspended_reason}
                        </span>
                      )}
                    </div>
                  </div>

                  {u.role !== 'admin' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      {!u.is_suspended && (
                        <input
                          type="text"
                          placeholder="Suspension reason (optional)"
                          value={suspendReasons[u.id] || ''}
                          onChange={(e) =>
                            setSuspendReasons((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs w-full sm:w-52"
                        />
                      )}

                      <button
                        type="button"
                        disabled={togglingUserId === u.id}
                        onClick={() => void handleToggleSuspension(u)}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition cursor-pointer whitespace-nowrap ${
                          u.is_suspended
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300'
                        }`}
                      >
                        {togglingUserId === u.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : u.is_suspended ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Ban className="w-3.5 h-3.5" />
                        )}
                        <span>{u.is_suspended ? 'Activate Account' : 'Suspend Account'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <form
              onSubmit={handleAdminPasswordChange}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4 min-w-0"
            >
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white">Change Admin Password</h2>
              </div>
              <p className="text-xs text-slate-400">
                Set a new password for your admin account.
              </p>

              <div>
                <label className="block text-xs text-slate-400 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Enter new admin password"
                  value={adminNewPassword}
                  onChange={(e) => setAdminNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  placeholder="Re-enter new admin password"
                  value={adminConfirmPassword}
                  onChange={(e) => setAdminConfirmPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={updatingAdminPassword}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {updatingAdminPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{updatingAdminPassword ? 'Updating...' : 'Update Admin Password'}</span>
              </button>
            </form>

            <form
              onSubmit={handleSendPromotionNotification}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4 min-w-0"
            >
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white">
                  Send Promotion to All Client Dashboards
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Appears automatically on every client&apos;s notification bell and activity log.
              </p>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Promotion Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Weekend Discount on Aged Accounts"
                  value={promoTitle}
                  onChange={(e) => setPromoTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Promotion Message</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Write the promotional update for clients..."
                  value={promoMessage}
                  onChange={(e) => setPromoMessage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={sendingPromoNotification}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs cursor-pointer"
              >
                {sendingPromoNotification && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {sendingPromoNotification ? 'Publishing...' : 'Publish Promotion to Clients'}
                </span>
              </button>
            </form>

            <form
              onSubmit={handleSendBroadcastEmail}
              className="rounded-2xl bg-slate-900 border border-slate-800 p-4 sm:p-6 space-y-4 lg:col-span-2 min-w-0"
            >
              <div className="flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white">
                  Send General Email to All Registered Clients
                </h2>
              </div>
              <p className="text-xs text-slate-400">
                Sends an email announcement to every registered client email address.
              </p>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Email Subject</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., New Aged Accounts Restocked on Social Vault"
                  value={broadcastSubject}
                  onChange={(e) => setBroadcastSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Email Message</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Write your announcement to all registered clients..."
                  value={broadcastBody}
                  onChange={(e) => setBroadcastBody(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={sendingBroadcastEmail}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer"
              >
                {sendingBroadcastEmail && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {sendingBroadcastEmail ? 'Sending Emails...' : 'Send Email to All Clients'}
                </span>
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}