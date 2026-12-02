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
    let refundedOrdersCount = 0;

    // 1. Reconcile any canceled/expired SMS orders that were not refunded yet
    const { data: unrefundedOrders } = await adminSupabase
      .from('sms_number_orders')
      .select('id, status, refunded_at, sms_code, received_at')
      .eq('user_id', user.id)
      .in('status', ['canceled', 'expired'])
      .is('refunded_at', null);

    if (Array.isArray(unrefundedOrders)) {
      for (const ord of unrefundedOrders) {
        if (ord.sms_code || ord.received_at) continue;

        const { data: rpcData, error: rpcErr } = await adminSupabase.rpc(
          'refund_sms_number_order',
          {
            p_order_id: ord.id,
            p_reason: 'Verify Payment refund reconciliation',
          }
        );

        if (!rpcErr) {
          const row = Array.isArray(rpcData) ? rpcData[0] : rpcData;
          const amount = Number(row?.refunded_amount ?? row?.amount_refunded ?? 1);
          if (row?.refunded === false || amount <= 0) {
            continue;
          }
          refundedOrdersCount += 1;
        }
      }
    }

    // 2. Read fresh wallet balance from profiles
    const { data: profile, error: profErr } = await adminSupabase
      .from('profiles')
      .select('wallet_balance')
      .eq('id', user.id)
      .single();

    if (profErr || !profile) {
      return NextResponse.json({ error: 'Profile wallet not found' }, { status: 404 });
    }

    const walletBalance = Number(profile.wallet_balance ?? 0);

    return NextResponse.json({
      wallet_balance: walletBalance,
      newBalance: walletBalance,
      refundedOrdersCount,
      fapshiConfirmed: false,
      message:
        refundedOrdersCount > 0
          ? `Refunded ${refundedOrdersCount} canceled/expired SMS order(s) and refreshed balance.`
          : 'Wallet balance and SMS orders are up to date.',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Payment verification failed' },
      { status: 500 }
    );
  }
}