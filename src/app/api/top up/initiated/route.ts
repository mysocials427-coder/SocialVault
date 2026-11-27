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

    const body = await request.json();
    const amount = Number(body.amount);

    // Fapshi requires a minimum transaction amount of 100 XAF
    if (!Number.isFinite(amount) || amount < 100) {
      return NextResponse.json(
        { error: 'Minimum top-up amount is 100 XAF' },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();

    // 1. Create a pending transaction record first to get our internal reference ID
    const { data: tx, error: txError } = await adminSupabase
      .from('transactions')
      .insert({
        user_id: user.id,
        type: 'topup',
        amount_xaf: amount,
        status: 'pending',
        metadata: { provider: 'fapshi' },
      })
      .select('id')
      .single();

    if (txError || !tx) {
      return NextResponse.json(
        { error: 'Could not initialize transaction record' },
        { status: 500 }
      );
    }

    // 2. Call Fapshi Initiate Pay API
    const baseUrl = process.env.FAPSHI_BASE_URL || 'https://sandbox.fapshi.com';
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    const fapshiResponse = await fetch(`${baseUrl}/initiate-pay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apiuser: process.env.FAPSHI_API_USER!,
        apikey: process.env.FAPSHI_API_KEY!,
      },
      body: JSON.stringify({
        amount: Math.round(amount),
        email: user.email,
        userId: user.id,
        externalId: tx.id,
        redirectUrl: `${appUrl}/dashboard?topup=checking`,
        message: 'SocialVault Wallet Top-up',
      }),
    });

    const fapshiData = await fapshiResponse.json();

    if (!fapshiResponse.ok || !fapshiData?.link || !fapshiData?.transId) {
      // Mark local transaction as failed if Fapshi rejected the request
      await adminSupabase
        .from('transactions')
        .update({ status: 'failed', metadata: { fapshi_error: fapshiData } })
        .eq('id', tx.id);

      return NextResponse.json(
        { error: fapshiData?.message || 'Fapshi payment initiation failed' },
        { status: 502 }
      );
    }

    // 3. Save Fapshi's transId on our pending transaction
    await adminSupabase
      .from('transactions')
      .update({ fapshi_trans_id: fapshiData.transId })
      .eq('id', tx.id);

    return NextResponse.json({
      paymentUrl: fapshiData.link,
      transId: fapshiData.transId,
    });
  } catch (err) {
    console.error('Fapshi initiate error:', err);
    return NextResponse.json(
      { error: 'Internal server error initiating top-up' },
      { status: 500 }
    );
  }
}