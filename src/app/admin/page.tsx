'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  ShieldCheck,
  Layers,
  KeyRound,
  PackageCheck,
  Users,
  LogOut,
  Plus,
  Ban,
  CheckCircle2,
  Loader2,
} from 'lucide-react';

interface Platform {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

interface AgeTier {
  id: string;
  platform_id: string;
  label: string;
  price_xaf: number;
  description: string | null;
}

interface InventoryRow {
  id: string;
  platform_id: string;
  age_tier_id: string;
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

export default function AdminDashboardPage() {
  const router = useRouter();
  const supabase = createClient();

  const [activeTab, setActiveTab] = useState<'catalog' | 'upload' | 'inventory' | 'users'>('catalog');
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [ageTiers, setAgeTiers] = useState<AgeTier[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [users, setUsers] = useState<UserProfileRow[]>([]);

  // New platform form
  const [platformName, setPlatformName] = useState('');
  const [platformDesc, setPlatformDesc] = useState('');
  const [savingPlatform, setSavingPlatform] = useState(false);

  // New age tier form
  const [tierPlatformId, setTierPlatformId] = useState('');
  const [tierLabel, setTierLabel] = useState('');
  const [tierPrice, setTierPrice] = useState('');
  const [tierDesc, setTierDesc] = useState('');
  const [savingTier, setSavingTier] = useState(false);

  // Upload logins form (single or bulk lines: username:password:email:notes)
  const [uploadPlatformId, setUploadPlatformId] = useState('');
  const [uploadTierId, setUploadTierId] = useState('');
  const [bulkLoginsText, setBulkLoginsText] = useState('');
  const [uploadingLogins, setUploadingLogins] = useState(false);

  // Suspension reason input per user
  const [suspendReasons, setSuspendReasons] = useState<Record<string, string>>({});
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  const loadAdminData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push('/login');
      return;
    }

    const { data: me } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .single();

    if (me?.is_suspended) {
      router.push('/suspended');
      return;
    }

    if (me?.role !== 'admin') {
      router.push('/dashboard');
      return;
    }

    const [
      { data: platData },
      { data: tierData },
      { data: invData },
      { data: usersData },
    ] = await Promise.all([
      supabase.from('platforms').select('*').order('name'),
      supabase.from('age_tiers').select('*').order('price_xaf', { ascending: true }),
      supabase
        .from('account_inventory')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200),
      supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);

    const pList = (platData || []) as Platform[];
    const tList = (tierData || []) as AgeTier[];

    setPlatforms(pList);
    setAgeTiers(tList);
    setInventory((invData || []) as InventoryRow[]);
    setUsers(
      ((usersData || []) as UserProfileRow[]).map((u) => ({
        ...u,
        wallet_balance: Number(u.wallet_balance || 0),
      }))
    );

    if (pList.length > 0) {
      setTierPlatformId((prev) => prev || pList[0].id);
      setUploadPlatformId((prev) => prev || pList[0].id);
    }

    setLoading(false);
  }, [router, supabase]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const tiersForUploadPlatform = ageTiers.filter((t) => t.platform_id === uploadPlatformId);

  useEffect(() => {
    if (tiersForUploadPlatform.length > 0) {
      if (!tiersForUploadPlatform.some((t) => t.id === uploadTierId)) {
        setUploadTierId(tiersForUploadPlatform[0].id);
      }
    } else {
      setUploadTierId('');
    }
  }, [uploadPlatformId, ageTiers, uploadTierId]);

  const clearAlerts = () => {
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleAddPlatform = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();
    if (!platformName.trim()) return;
    setSavingPlatform(true);

    const { error } = await supabase.from('platforms').insert({
      name: platformName.trim(),
      description: platformDesc.trim() || null,
      is_active: true,
    });

    setSavingPlatform(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setPlatformName('');
    setPlatformDesc('');
    setStatusMsg('Platform added successfully.');
    await loadAdminData();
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
    setStatusMsg(`Updated ${platform.name} status.`);
    await loadAdminData();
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
    await loadAdminData();
  };

  const handleUploadLogins = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAlerts();

    if (!uploadPlatformId || !uploadTierId) {
      setErrorMsg('Select both a platform and an age tier first.');
      return;
    }

    const lines = bulkLoginsText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setErrorMsg('Enter at least one login line (username:password:email:notes).');
      return;
    }

    const rowsToInsert = lines.map((line) => {
      const parts = line.split(':').map((p) => p.trim());
      return {
        platform_id: uploadPlatformId,
        age_tier_id: uploadTierId,
        status: 'available',
        credentials: {
          username: parts[0] || '',
          password: parts[1] || '',
          ...(parts[2] ? { email: parts[2] } : {}),
          ...(parts[3] ? { notes: parts.slice(3).join(':') } : {}),
        },
      };
    });

    setUploadingLogins(true);
    const { error } = await supabase.from('account_inventory').insert(rowsToInsert);
    setUploadingLogins(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setBulkLoginsText('');
    setStatusMsg(`Uploaded ${rowsToInsert.length} login account(s) into available stock.`);
    await loadAdminData();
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
      nextSuspendedState
        ? `Suspended ${targetUser.email}.`
        : `Reactivated ${targetUser.email}.`
    );
    await loadAdminData();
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
        <span>Loading Admin Dashboard...</span>
      </div>
    );
  }

  const platformMap = Object.fromEntries(platforms.map((p) => [p.id, p.name]));
  const tierMap = Object.fromEntries(ageTiers.map((t) => [t.id, t.label]));
  const availableCount = inventory.filter((i) => i.status === 'available').length;
  const soldCount = inventory.filter((i) => i.status === 'sold').length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/70 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5 font-bold text-lg">
            <ShieldCheck className="w-6 h-6 text-emerald-400" />
            <span>SocialVault</span>
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              Admin
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Quick Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Platforms</div>
            <div className="text-2xl font-extrabold text-white mt-1">{platforms.length}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Available Logins</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1">{availableCount}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Sold (Locked to Buyers)</div>
            <div className="text-2xl font-extrabold text-sky-400 mt-1">{soldCount}</div>
          </div>
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4">
            <div className="text-xs text-slate-400">Registered Users</div>
            <div className="text-2xl font-extrabold text-white mt-1">{users.length}</div>
          </div>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm">
            {statusMsg}
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Platforms & Age Tiers</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'upload'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Upload Logins</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inventory')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'inventory'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <PackageCheck className="w-4 h-4" />
            <span>Inventory</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              activeTab === 'users'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Users & Suspension</span>
          </button>
        </div>

        {/* TAB 1: PLATFORMS & AGE TIERS */}
        {activeTab === 'catalog' && (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Add Platform */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-bold text-white">Add Social Media Platform</h2>
              <form onSubmit={handleAddPlatform} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Platform Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Instagram, TikTok, Facebook, X"
                    value={platformName}
                    onChange={(e) => setPlatformName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Short Description (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., Verified email access, clean history"
                    value={platformDesc}
                    onChange={(e) => setPlatformDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingPlatform}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{savingPlatform ? 'Saving...' : 'Add Platform'}</span>
                </button>
              </form>

              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-400">Existing Platforms</div>
                {platforms.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between bg-slate-950 border border-slate-800/90 px-3.5 py-2.5 rounded-xl text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">{p.name}</span>
                      {p.description && <span className="text-slate-400 ml-2">{p.description}</span>}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePlatformActive(p)}
                      className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                        p.is_active
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {p.is_active ? 'Active' : 'Hidden'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Add Age Tier */}
            <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4">
              <h2 className="text-base font-bold text-white">Add Account Age & Price (XAF)</h2>
              <form onSubmit={handleAddAgeTier} className="space-y-3">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Platform</label>
                  <select
                    value={tierPlatformId}
                    onChange={(e) => setTierPlatformId(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  >
                    {platforms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Age Label</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., 6 Months Old, 2021 Aged"
                      value={tierLabel}
                      onChange={(e) => setTierLabel(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Price (XAF)</label>
                    <input
                      type="number"
                      min={1}
                      required
                      placeholder="e.g., 5000"
                      value={tierPrice}
                      onChange={(e) => setTierPrice(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Notes (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., Original email included"
                    value={tierDesc}
                    onChange={(e) => setTierDesc(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingTier}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{savingTier ? 'Saving...' : 'Add Age Tier'}</span>
                </button>
              </form>

              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-400">Configured Age Tiers</div>
                {ageTiers.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between bg-slate-950 border border-slate-800/90 px-3.5 py-2.5 rounded-xl text-xs"
                  >
                    <div>
                      <span className="font-semibold text-emerald-400 mr-2">
                        {platformMap[t.platform_id] || 'Platform'}
                      </span>
                      <span className="font-bold text-white">{t.label}</span>
                    </div>
                    <span className="font-bold text-white">
                      {Number(t.price_xaf).toLocaleString()} XAF
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: UPLOAD LOGINS */}
        {activeTab === 'upload' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 p-6 max-w-3xl space-y-4">
            <h2 className="text-base font-bold text-white">Upload Account Logins (Single or Bulk)</h2>
            <p className="text-xs text-slate-400">
              Select the platform and account age tier, then paste one login per line using{' '}
              <code className="text-emerald-300">username:password:email:notes</code>. Each account
              is sold once and removed from available stock upon purchase.
            </p>

            <form onSubmit={handleUploadLogins} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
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
                  <label className="block text-xs text-slate-400 mb-1">Account Age Tier</label>
                  <select
                    value={uploadTierId}
                    onChange={(e) => setUploadTierId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                  >
                    {tiersForUploadPlatform.length === 0 ? (
                      <option value="">No age tiers for this platform</option>
                    ) : (
                      tiersForUploadPlatform.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label} ({Number(t.price_xaf).toLocaleString()} XAF)
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Login Credentials (One Account Per Line)
                </label>
                <textarea
                  rows={7}
                  required
                  placeholder={`user_one:Pass123!:mail1@example.com:2FA backup ready\nuser_two:Pass456#:mail2@example.com:Clean IP`}
                  value={bulkLoginsText}
                  onChange={(e) => setBulkLoginsText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white"
                />
              </div>

              <button
                type="submit"
                disabled={uploadingLogins || !uploadTierId}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-bold text-sm cursor-pointer"
              >
                {uploadingLogins && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{uploadingLogins ? 'Uploading...' : 'Upload Logins to Stock'}</span>
              </button>
            </form>
          </div>
        )}

        {/* TAB 3: INVENTORY */}
        {activeTab === 'inventory' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-800">
              <h2 className="text-base font-bold text-white">Inventory Status (Available vs. Sold)</h2>
            </div>
            <div className="divide-y divide-slate-800/80">
              {inventory.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">No inventory items yet.</div>
              ) : (
                inventory.map((item) => (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-white">
                        {platformMap[item.platform_id] || 'Platform'}
                      </span>
                      <span className="mx-2 text-slate-500">•</span>
                      <span className="text-emerald-400 font-semibold">
                        {tierMap[item.age_tier_id] || 'Tier'}
                      </span>
                      <span className="mx-2 text-slate-500">•</span>
                      <span className="font-mono text-slate-300">
                        {item.credentials?.username || '—'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {item.status === 'sold' ? (
                        <span className="px-2.5 py-1 rounded-full bg-sky-500/15 text-sky-300 font-semibold">
                          Sold (Buyer: {item.buyer_id?.slice(0, 8)}...)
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

        {/* TAB 4: USERS & SUSPENSION */}
        {activeTab === 'users' && (
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-800">
              <h2 className="text-base font-bold text-white">User Accounts — Suspend or Activate</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Suspended users are blocked from signing in to dashboards or purchasing accounts until reactivated.
              </p>
            </div>

            <div className="divide-y divide-slate-800/80">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-white text-sm">{u.email}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 uppercase text-[10px] font-semibold">
                        {u.role}
                      </span>
                      {u.is_suspended ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-400 font-semibold">
                          Suspended
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                          Active
                        </span>
                      )}
                    </div>
                    <div className="text-slate-400">
                      Wallet: <strong className="text-white">{u.wallet_balance.toLocaleString()} XAF</strong>
                      {u.suspended_reason && (
                        <span className="ml-3 text-red-300">Reason: {u.suspended_reason}</span>
                      )}
                    </div>
                  </div>

                  {u.role !== 'admin' && (
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      {!u.is_suspended && (
                        <input
                          type="text"
                          placeholder="Suspension reason (optional)"
                          value={suspendReasons[u.id] || ''}
                          onChange={(e) =>
                            setSuspendReasons((prev) => ({ ...prev, [u.id]: e.target.value }))
                          }
                          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs"
                        />
                      )}

                      <button
                        type="button"
                        disabled={togglingUserId === u.id}
                        onClick={() => handleToggleSuspension(u)}
                        className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl font-bold text-xs transition cursor-pointer ${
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
      </main>
    </div>
  );
}