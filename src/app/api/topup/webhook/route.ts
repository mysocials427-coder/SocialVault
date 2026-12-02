import { after, NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifySuccessfulTopUp } from '@/lib/topup-notifications';

export async function POST(request: Request) {
  try {
    const payload = await request.json();
    const transId = typeof payload?.transId === 'string' ? payload.transId.trim() : '';

    if (!transId) {
      return NextResponse.json({ error: 'Missing transId' }, { status: 400 });
    }

    const baseUrl = (process.env.FAPSHI_BASE_URL || 'https://live.fapshi.com').replace(
      /\/+$/,
      ''
    );
    const apiUser = process.env.FAPSHI_API_USER;
    const apiKey = process.env.FAPSHI_API_KEY;
    if (!apiUser || !apiKey) {
      return NextResponse.json({ error: 'Fapshi API credentials are not configured' }, { status: 500 });
    }

    const verifyRes = await fetch(`${baseUrl}/payment-status/${encodeURIComponent(transId)}`, {
      method: 'GET',
      headers: {
        apiuser: apiUser,
        apikey: apiKey,
      },
    });

    if (!verifyRes.ok) {
      return NextResponse.json({ error: 'Failed to verify with Fapshi' }, { status: 502 });
    }

    const statusData = await verifyRes.json();
    const status = String(statusData?.status || '').trim().toUpperCase();
    const adminSupabase = createAdminClient();

    if (status === 'SUCCESSFUL') {
      const { data, error } = await adminSupabase.rpc('credit_wallet_from_fapshi', {
        p_fapshi_trans_id: transId,
      });

      if (error) {
        console.error('RPC credit error:', error);
        return NextResponse.json({ error: 'Database credit error' }, { status: 500 });
      }

      const { error: updateError } = await adminSupabase
        .from('transactions')
        .update({ status: 'successful' })
        .eq('fapshi_trans_id', transId)
        .eq('status', 'pending');

      if (updateError) {
        console.error('Top-up status update error:', updateError);
        return NextResponse.json({ error: 'Database status update error' }, { status: 500 });
      }

      after(async () => {
        try {
          await notifySuccessfulTopUp(
            adminSupabase,
            transId,
            String(statusData?.status || 'SUCCESSFUL'),
            statusData?.amount
          );
        } catch (notifyErr) {
          console.error('Top-up notification error:', notifyErr);
        }
      });

      return NextResponse.json({ received: true, result: data });
    }

    if (status === 'FAILED' || status === 'EXPIRED') {
      const { error: updateError } = await adminSupabase
        .from('transactions')
        .update({ status: 'failed' })
        .eq('fapshi_trans_id', transId)
        .eq('status', 'pending');

      if (updateError) {
        console.error('Top-up failed-status update error:', updateError);
        return NextResponse.json({ error: 'Database status update error' }, { status: 500 });
      }
    }

    return NextResponse.json({ received: true, status: statusData?.status || 'PENDING' });
  } catch (err) {
    console.error('Fapshi webhook error:', err);
    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}