import { after, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { notifySuccessfulTopUp } from '@/lib/topup-notifications';

type VerificationBody = {
  transactionId?: unknown;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as VerificationBody | null;
    const transactionId =
      typeof body?.transactionId === 'string' ? body.transactionId.trim() : '';

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const adminSupabase = createAdminClient();
    let transactionsQuery = adminSupabase
      .from('transactions')
      .select('id, fapshi_trans_id, status, amount_xaf')
      .eq('user_id', user.id)
      .eq('type', 'topup');

    if (transactionId) {
      transactionsQuery = transactionsQuery.eq('id', transactionId);
    } else {
      transactionsQuery = transactionsQuery
        .eq('status', 'pending')
        .not('fapshi_trans_id', 'is', null);
    }

    const { data: transactions, error: transactionsError } = await transactionsQuery
      .order('created_at', { ascending: false })
      .limit(transactionId ? 1 : 10);

    if (transactionsError) {
      console.error('Failed to load topups for verification:', transactionsError);
      return NextResponse.json({ error: 'Failed to load top-ups for verification' }, { status: 500 });
    }

    if (!transactions || transactions.length === 0) {
      if (transactionId) {
        return NextResponse.json({ error: 'Top-up transaction not found' }, { status: 404 });
      }

      const { data: latestTopup, error: latestTopupErr } = await adminSupabase
        .from('transactions')
        .select('status, fapshi_trans_id, amount_xaf')
        .eq('user_id', user.id)
        .eq('type', 'topup')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestTopupErr) {
        console.error('Failed to load latest topup:', latestTopupErr);
        return NextResponse.json({ error: 'Failed to load latest top-up' }, { status: 500 });
      }

      const latestTransId = String(latestTopup?.fapshi_trans_id || '').trim();
      if (latestTopup?.status === 'successful' && latestTransId) {
        after(async () => {
          try {
            await notifySuccessfulTopUp(
              adminSupabase,
              latestTransId,
              'SUCCESSFUL',
              latestTopup.amount_xaf
            );
          } catch (err) {
            console.error(`Top-up notification retry failed for ${latestTransId}:`, err);
          }
        });
      }

      return NextResponse.json({
        updated: 0,
        confirmed: 0,
        checked: 0,
        alreadyConfirmed: latestTopup?.status === 'successful',
        referenceMissing:
          latestTopup?.status === 'pending' && !latestTopup?.fapshi_trans_id,
      });
    }

    if (transactionId && transactions[0].status === 'successful') {
      const transId = String(transactions[0].fapshi_trans_id || '').trim();
      if (transId) {
        after(async () => {
          try {
            await notifySuccessfulTopUp(
              adminSupabase,
              transId,
              'SUCCESSFUL',
              transactions[0].amount_xaf
            );
          } catch (err) {
            console.error(`Top-up notification retry failed for ${transId}:`, err);
          }
        });
      }

      return NextResponse.json({
        updated: 0,
        confirmed: 0,
        checked: 0,
        alreadyConfirmed: true,
      });
    }

    if (transactionId && transactions[0].status === 'failed') {
      return NextResponse.json({ updated: 0, confirmed: 0, checked: 0, failed: 1 });
    }

    const baseUrl = (process.env.FAPSHI_BASE_URL || 'https://live.fapshi.com').replace(
      /\/+$/,
      ''
    );
    const apiUser = process.env.FAPSHI_API_USER || '';
    const apiKey = process.env.FAPSHI_API_KEY || '';

    let creditedCount = 0;
    let confirmedCount = 0;
    let pendingCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    for (const tx of transactions) {
      const transId = String(tx.fapshi_trans_id || '').trim();
      if (!transId) {
        errors.push(`Missing Fapshi transaction ID for transaction ${tx.id}`);
        continue;
      }

      let data: { status?: unknown; amount?: unknown };
      try {
        const res = await fetch(`${baseUrl}/payment-status/${encodeURIComponent(transId)}`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            apiuser: apiUser,
            apikey: apiKey,
          },
        });

        if (!res.ok) {
          errors.push(`Fapshi status ${res.status} for ${transId}`);
          continue;
        }

        data = await res.json();
      } catch (err) {
        errors.push(
          `Fapshi request failed for ${transId}: ${err instanceof Error ? err.message : String(err)}`
        );
        continue;
      }

      const status = String(data?.status || '').trim().toUpperCase();

      if (status === 'SUCCESSFUL') {
        let rpcResult: unknown;
        try {
          const { data: result, error: rpcError } = await adminSupabase.rpc(
            'credit_wallet_from_fapshi',
            { p_fapshi_trans_id: transId }
          );

          if (rpcError) {
            errors.push(`RPC error for ${transId}: ${rpcError.message}`);
            continue;
          }
          rpcResult = result;
        } catch (err) {
          errors.push(
            `RPC error for ${transId}: ${err instanceof Error ? err.message : String(err)}`
          );
          continue;
        }

        const { error: updateError } = await adminSupabase
          .from('transactions')
          .update({ status: 'successful' })
          .eq('id', tx.id)
          .eq('status', 'pending');

        if (updateError) {
          errors.push(`Failed to mark transaction ${transId} successful: ${updateError.message}`);
          continue;
        }

        confirmedCount++;
        const wasCredited = Boolean(
          (Array.isArray(rpcResult)
            ? (rpcResult[0] as { credited?: boolean } | undefined)?.credited
            : (rpcResult as { credited?: boolean } | null)?.credited) ?? true
        );
        if (wasCredited) creditedCount++;

        after(async () => {
          try {
            await notifySuccessfulTopUp(
              adminSupabase,
              transId,
              String(data.status || 'SUCCESSFUL'),
              data.amount
            );
          } catch (err) {
            console.error(`Top-up notification failed for ${transId}:`, err);
          }
        });
      } else if (status === 'FAILED' || status === 'EXPIRED') {
        const { error: updateError } = await adminSupabase
          .from('transactions')
          .update({ status: 'failed' })
          .eq('id', tx.id)
          .eq('status', 'pending');

        if (updateError) {
          errors.push(`Failed to mark transaction ${transId} failed: ${updateError.message}`);
        } else {
          failedCount++;
        }
      } else {
        pendingCount++;
      }
    }

    return NextResponse.json({
      updated: creditedCount,
      confirmed: confirmedCount,
      checked: transactions.length,
      pending: pendingCount,
      failed: failedCount,
      ...(errors.length > 0 ? { errors } : {}),
    });
  } catch (err) {
    console.error('Verify pending topups error:', err);
    return NextResponse.json({ error: 'Verification failed' }, { status: 500 });
  }
}
