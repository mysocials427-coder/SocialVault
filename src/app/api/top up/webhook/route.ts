import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const transId: string | undefined = payload?.transId;

    if (!transId) {
      return NextResponse.json({ error: 'Missing transId' }, { status: 400 });
    }

    // Always re-verify status directly with Fapshi API before crediting wallet
    const baseUrl = process.env.FAPSHI_BASE_URL || 'https://sandbox.fapshi.com';
    const verifyRes = await fetch(`${baseUrl}/payment-status/${encodeURIComponent(transId)}`, {
      method: 'GET',
      headers: {
        apiuser: process.env.FAPSHI_API_USER!,
        apikey: process.env.FAPSHI_API_KEY!,
      },
    });

    const statusData = await verifyRes.json();

    if (!verifyRes.ok) {
      return NextResponse.json({ error: 'Failed to verify with Fapshi' }, { status: 502 });
    }

    const adminSupabase = createAdminClient();

    if (statusData?.status === 'SUCCESSFUL') {
      const { data, error } = await adminSupabase.rpc('credit_wallet_from_fapshi', {
        p_fapshi_trans_id: transId,
      });

      if (error) {
        console.error('RPC credit error:', error);
        return NextResponse.json({ error: 'Database credit error' }, { status: 500 });
      }

      return NextResponse.json({ received: true, result: data });
    }

    if (statusData?.status === 'FAILED' || statusData?.status === 'EXPIRED') {
      await adminSupabase
        .from('transactions')
        .update({ status: 'failed' })
        .eq('fapshi_trans_id', transId)
        .eq('status', 'pending');
    }

    return NextResponse.json({ received: true, status: statusData?.status || 'PENDING' });
  } catch (err) {
    console.error('Fapshi webhook error:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}