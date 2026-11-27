import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminSupabase = createAdminClient();

    // Find recent pending top-ups for this user
    const { data: pendingTxs } = await adminSupabase
      .from('transactions')
      .select('fapshi_trans_id')
      .eq('user_id', user.id)
      .eq('type', 'topup')
      .eq('status', 'pending')
      .not('fapshi_trans_id', 'is', null)
      .order('created_at', { ascending: false })
      .limit(5);

    if (!pendingTxs || pendingTxs.length === 0) {
      return NextResponse.json({ updated: 0 });
    }

    const baseUrl = process.env.FAPSHI_BASE_URL || 'https://sandbox.fapshi.com';
    let creditedCount = 0;

    for (const tx of pendingTxs) {
      const transId = tx.fapshi_trans_id!;
      const res = await fetch(`${baseUrl}/payment-status/${encodeURIComponent(transId)}`, {
        method: 'GET',
        headers: {
          apiuser: process.env.FAPSHI_API_USER!,
          apikey: process.env.FAPSHI_API_KEY!,
        },
      });

      if (!res.ok) continue;
      const data = await res.json();

      if (data?.status === 'SUCCESSFUL') {
        const { data: rpcResult } = await adminSupabase.rpc('credit_wallet_from_fapshi', {
          p_fapshi_trans_id: transId,
        });
        if (rpcResult?.credited) creditedCount++;
      } else if (data?.status === 'FAILED' || data?.status === 'EXPIRED') {
        await adminSupabase
          .from('transactions')
          .update({ status: 'failed' })
          .eq('fapshi_trans_id', transId)
          .eq('status', 'pending');
      }
    }

    return NextResponse.json({ updated: creditedCount });
  } catch (err) {
    console.error('Verify pending topups error:', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}