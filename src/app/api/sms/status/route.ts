import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { cancelVoidMobVerification, getVoidMobVerification } from '@/lib/voidmob';

type AdminClient = ReturnType<typeof createAdminClient>;

async function readProfileBalance(adminSupabase: AdminClient, userId: string): Promise<number> {
  const { data: profile } = await adminSupabase
    .from('profiles')
    .select('wallet_balance')
    .eq('id', userId)
    .maybeSingle();

  const raw = profile?.wallet_balance;
  return raw !== undefined && raw !== null && Number.isFinite(Number(raw)) ? Number(raw) : 0;
}

async function writeProfileBalance(
  adminSupabase: AdminClient,
  userId: string,
  nextBalance: number
): Promise<boolean> {
  const { error } = await adminSupabase
    .from('profiles')
    .update({ wallet_balance: nextBalance })
    .eq('id', userId);

  return !error;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const orderId = String(body.orderId || '').trim();
    const cancelRequested = Boolean(body.cancel);

    if (!orderId) {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
    }

    const adminSupabase = createAdminClient();
    const { data: order, error: orderErr } = await adminSupabase
      .from('sms_number_orders')
      .select('*')
      .eq('id', orderId)
      .eq('user_id', user.id)
      .single();

    if (orderErr || !order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Once completed / code received, never allow refund or re-debit
    if (
      order.status === 'completed' ||
      order.status === 'received' ||
      Boolean(order.sms_code) ||
      Boolean(order.received_at)
    ) {
      const currentBalance = await readProfileBalance(adminSupabase, user.id);
      return NextResponse.json({
        order,
        wallet_balance: currentBalance,
        newBalance: currentBalance,
      });
    }

    const nowMs = Date.now();
    const expiresMs = new Date(order.expires_at).getTime();
    const isExpired = Number.isFinite(expiresMs) && nowMs >= expiresMs;

    // 1. Poll VoidMob for an incoming SMS code when not explicitly canceling
    if (!cancelRequested && order.provider_order_id) {
      const verification = await getVoidMobVerification(String(order.provider_order_id));
      const code = String(verification.code || '').trim();

      if (code || verification.status === 'code_received') {
        const priceXaf = Number(order.price_xaf || 0);
        const currentBalance = await readProfileBalance(adminSupabase, user.id);
        let nextBalance = currentBalance;

        if (priceXaf > 0) {
          if (currentBalance < priceXaf) {
            return NextResponse.json(
              {
                error: `Insufficient balance (${currentBalance} XAF) to complete SMS charge (${priceXaf} XAF)`,
              },
              { status: 400 }
            );
          }

          nextBalance = currentBalance - priceXaf;
          const updated = await writeProfileBalance(adminSupabase, user.id, nextBalance);
          if (!updated) {
            return NextResponse.json(
              { error: 'Failed to debit wallet balance on profile' },
              { status: 500 }
            );
          }

          await adminSupabase.from('transactions').insert({
            user_id: user.id,
            type: 'debit',
            amount_xaf: priceXaf,
            status: 'completed',
            metadata: {
              kind: 'sms_charge',
              order_id: order.id,
              provider_order_id: order.provider_order_id,
              code,
            },
            platform_name: order.service_name || order.service_code,
            tier_label: order.country_name || order.country_code,
            buyer_email: user.email || null,
          });
        }

        const { data: completedOrder, error: updateErr } = await adminSupabase
          .from('sms_number_orders')
          .update({
            status: 'completed',
            sms_code: code || order.sms_code || null,
            sms_text: code ? `Verification code: ${code}` : order.sms_text || null,
            received_at: verification.code_received_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
            metadata: {
              ...(typeof order.metadata === 'object' && order.metadata !== null
                ? (order.metadata as Record<string, unknown>)
                : {}),
              voidmob_verification: verification,
            },
          })
          .eq('id', order.id)
          .select('*')
          .single();

        if (updateErr) {
          return NextResponse.json({ error: updateErr.message }, { status: 500 });
        }

        return NextResponse.json({
          order: completedOrder || order,
          wallet_balance: nextBalance,
          newBalance: nextBalance,
        });
      }

      if (verification.status === 'cancelled' || verification.status === 'expired') {
        const { data: rpcData, error: rpcErr } = await adminSupabase.rpc(
          'refund_sms_number_order',
          {
            p_order_id: order.id,
            p_reason: `VoidMob verification ${verification.status}`,
          }
        );

        if (rpcErr) {
          return NextResponse.json({ error: rpcErr.message }, { status: 500 });
        }

        const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
        const refundedAmount =
          rpcRow?.refunded_amount !== undefined && rpcRow?.refunded_amount !== null
            ? Number(rpcRow.refunded_amount)
            : 0;
        const refundedBalance =
          rpcRow?.new_balance !== undefined && rpcRow?.new_balance !== null
            ? Number(rpcRow.new_balance)
            : await readProfileBalance(adminSupabase, user.id);

        const { data: closedOrder } = await adminSupabase
          .from('sms_number_orders')
          .select('*')
          .eq('id', order.id)
          .single();

        return NextResponse.json({
          order: closedOrder || order,
          refundedAmount,
          wallet_balance: refundedBalance,
          newBalance: refundedBalance,
        });
      }
    }

    // 2. Handle explicit cancel or expiration via refund_sms_number_order RPC
    if (cancelRequested || isExpired) {
      if (order.provider_order_id) {
        try {
          await cancelVoidMobVerification(String(order.provider_order_id), `cancel-${order.id}`);
        } catch {
          // Continue with refund even if already expired or cancelled on VoidMob
        }
      }

      const reason = cancelRequested ? 'Order canceled by user' : 'SMS rental window expired';
      const { data: rpcData, error: rpcErr } = await adminSupabase.rpc(
        'refund_sms_number_order',
        {
          p_order_id: order.id,
          p_reason: reason,
        }
      );

      if (rpcErr) {
        return NextResponse.json({ error: rpcErr.message }, { status: 500 });
      }

      const rpcRow = Array.isArray(rpcData) ? rpcData[0] : rpcData;
      const refundedAmount =
        rpcRow?.refunded_amount !== undefined && rpcRow?.refunded_amount !== null
          ? Number(rpcRow.refunded_amount)
          : 0;
      const refundedBalance =
        rpcRow?.new_balance !== undefined && rpcRow?.new_balance !== null
          ? Number(rpcRow.new_balance)
          : await readProfileBalance(adminSupabase, user.id);

      const { data: refundedOrder } = await adminSupabase
        .from('sms_number_orders')
        .select('*')
        .eq('id', order.id)
        .single();

      return NextResponse.json({
        order: refundedOrder || order,
        refundedAmount,
        wallet_balance: refundedBalance,
        newBalance: refundedBalance,
      });
    }

    return NextResponse.json({ order });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Status check failed' },
      { status: 500 }
    );
  }
}