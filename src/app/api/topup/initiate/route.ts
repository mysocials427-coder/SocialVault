import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const amount = Number(body?.amount);

    if (!Number.isFinite(amount) || amount < 100) {
      return NextResponse.json(
        { error: 'Minimum top-up amount is 100 XAF' },
        { status: 400 }
      );
    }

    const baseUrl = (process.env.FAPSHI_BASE_URL || 'https://live.fapshi.com').replace(/\/+$/, '');
    const apiUser = process.env.FAPSHI_API_USER;
    const apiKey = process.env.FAPSHI_API_KEY;

    if (!apiUser || !apiKey) {
      return NextResponse.json(
        { error: 'Fapshi API credentials are not configured on the server' },
        { status: 500 }
      );
    }

    const adminSupabase = createAdminClient();

    // 1. Create pending transaction record first to get internal reference ID
    const { data: tx, error: txError } = await adminSupabase
      .from('transactions')
      .insert({
        user_id: user.id,
        type: 'topup',
        amount_xaf: Math.round(amount),
        status: 'pending',
        metadata: { provider: 'fapshi' },
      })
      .select('id')
      .single();

    if (txError || !tx) {
      console.error('Supabase transaction insert error:', txError);
      return NextResponse.json(
        { error: `Could not initialize transaction record: ${txError?.message || 'Unknown error'}` },
        { status: 500 }
      );
    }

    // 2. Build the return URL. Local development must return to the local app.
    const configuredAppUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(
      /\/+$/,
      ''
    );
    const isLocalhost =
      configuredAppUrl.includes('localhost') || configuredAppUrl.includes('127.0.0.1');
    const useProductionFallback =
      process.env.NODE_ENV === 'production' &&
      baseUrl.includes('live.fapshi.com') &&
      isLocalhost;
    const redirectBase =
      useProductionFallback ? 'https://prosocialvault.com' : configuredAppUrl;
    const redirectUrl = new URL(`${redirectBase}/dashboard`);
    redirectUrl.searchParams.set('topup', 'checking');
    redirectUrl.searchParams.set('transactionId', tx.id);

    const fapshiResponse = await fetch(`${baseUrl}/initiate-pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apiuser: apiUser,
        apikey: apiKey,
      },
      body: JSON.stringify({
        amount: Math.round(amount),
        email: user.email,
        userId: user.id,
        externalId: tx.id,
        redirectUrl: redirectUrl.toString(),
        message: 'SocialVault Wallet Top-up',
      }),
    });

    const rawText = await fapshiResponse.text();
    let fapshiData: Record<string, unknown> | null = null;
    try {
      fapshiData = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      fapshiData = { raw: rawText };
    }

    const paymentLink = typeof fapshiData?.link === 'string' ? fapshiData.link : null;
    const transId = typeof fapshiData?.transId === 'string' ? fapshiData.transId : null;

    if (!fapshiResponse.ok || !paymentLink || !transId) {
      await adminSupabase
        .from('transactions')
        .update({ status: 'failed', metadata: { fapshi_error: fapshiData } })
        .eq('id', tx.id);

      const upstreamMessage =
        typeof fapshiData?.message === 'string'
          ? fapshiData.message
          : 'Fapshi payment initiation failed';

      return NextResponse.json({ error: upstreamMessage }, { status: 502 });
    }

    // 3. Store Fapshi transId on the pending transaction
    const { error: transactionUpdateError } = await adminSupabase
      .from('transactions')
      .update({ fapshi_trans_id: transId })
      .eq('id', tx.id);

    if (transactionUpdateError) {
      console.error('Fapshi transaction ID save error:', transactionUpdateError);
      await adminSupabase
        .from('transactions')
        .update({ status: 'failed' })
        .eq('id', tx.id)
        .eq('status', 'pending');
      return NextResponse.json(
        { error: 'Could not save the Fapshi transaction reference.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      paymentUrl: paymentLink,
      transId,
    });
  } catch (err) {
    console.error('Fapshi initiate error:', err);
    return NextResponse.json(
      { error: 'Internal server error initiating top-up' },
      { status: 500 }
    );
  }
}