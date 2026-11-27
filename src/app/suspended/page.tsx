'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Ban, LogOut } from 'lucide-react';

export default function SuspendedPage() {
  const router = useRouter();
  const supabase = createClient();
  const [reason, setReason] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('is_suspended, suspended_reason')
        .eq('id', user.id)
        .single();

      if (!data?.is_suspended) {
        router.push('/dashboard');
        return;
      }
      setReason(data.suspended_reason);
    })();
  }, [router, supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center px-4">
      <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-red-500/30 p-8 text-center space-y-4">
        <Ban className="w-10 h-10 text-red-400 mx-auto" />
        <h1 className="text-xl font-bold text-white">Account Suspended</h1>
        <p className="text-sm text-slate-300">
          Your account has been temporarily suspended by an administrator.
        </p>
        {reason && (
          <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs text-slate-400">
            Reason: {reason}
          </div>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
}