import { createAdminClient } from '@/lib/supabase/admin';
import { sendPushToUser } from '@/lib/webPush';

const ADMIN_ALERT_EMAIL = 'admin@prosocialvault.com';

type AdminSupabase = ReturnType<typeof createAdminClient>;

function resolveFromAddress(): string {
  const raw =
    process.env.RESEND_FROM_EMAIL ||
    process.env.EMAIL_FROM ||
    'Social Vault <admin@prosocialvault.com>';
  const cleaned = raw.trim().replace(/^["']|["']$/g, '');
  const match = cleaned.match(/^([^<]+?)\s*<([^>]+)>$/);
  if (match) {
    const displayName = match[1].trim().replace(/^["']|["']$/g, '');
    const emailAddr = match[2].trim();
    return `${displayName} <${emailAddr}>`;
  }
  return cleaned;
}

async function sendSuccessfulTopUpEmail(params: {
  transId: string;
  amountXaf: number;
  clientEmail?: string | null;
  clientName?: string | null;
  newBalance?: number | null;
  fapshiStatus?: string | null;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn('Top-up alert email skipped: RESEND_API_KEY is not configured.');
    return false;
  }

  const formattedAmount = Number(params.amountXaf || 0).toLocaleString();
  const formattedBalance =
    typeof params.newBalance === 'number' && Number.isFinite(params.newBalance)
      ? `${params.newBalance.toLocaleString()} XAF`
      : 'Updated';
  const lines = [
    'A client has completed a successful wallet top-up on Social Vault.',
    '',
    `Client Name: ${params.clientName || 'N/A'}`,
    `Client Email: ${params.clientEmail || 'N/A'}`,
    `Amount Credited: ${formattedAmount} XAF`,
    `New Wallet Balance: ${formattedBalance}`,
    `Fapshi Transaction ID: ${params.transId}`,
    `Fapshi Status: ${params.fapshiStatus || 'SUCCESSFUL'}`,
  ];

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: resolveFromAddress(),
      to: [ADMIN_ALERT_EMAIL],
      subject: `Successful Wallet Top-Up: ${formattedAmount} XAF (${params.transId})`,
      text: lines.join('\n'),
    }),
  });

  if (!res.ok) {
    console.error('Resend top-up email failed:', res.status, await res.text());
  }
  return res.ok;
}

export async function notifySuccessfulTopUp(
  adminSupabase: AdminSupabase,
  transId: string,
  fapshiStatus: string,
  fallbackAmount?: unknown
): Promise<void> {
  const { data: tx, error: transactionError } = await adminSupabase
    .from('transactions')
    .select('id, user_id, amount_xaf, metadata')
    .eq('fapshi_trans_id', transId)
    .eq('type', 'topup')
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (transactionError) {
    throw new Error(`Failed to load transaction for notification: ${transactionError.message}`);
  }
  if (!tx) return;

  const currentMeta =
    tx.metadata && typeof tx.metadata === 'object'
      ? (tx.metadata as Record<string, unknown>)
      : {};
  let profile: {
    email?: string | null;
    full_name?: string | null;
    wallet_balance?: number | null;
  } | null = null;

  if (!currentMeta.topup_email_notified) {
    const { data: profileData, error: profileError } = await adminSupabase
      .from('profiles')
      .select('email, full_name, wallet_balance')
      .eq('id', tx.user_id)
      .maybeSingle();

    profile = profileData;
    if (profileError) {
      console.error('Failed to load profile for top-up notification:', profileError);
    }
  }

  const rawAmount =
    tx.amount_xaf !== undefined && tx.amount_xaf !== null
      ? tx.amount_xaf
      : fallbackAmount ?? 0;
  const amountXaf = Number(rawAmount) || 0;
  const updatedMeta = { ...currentMeta };
  let metadataChanged = false;

  if (!currentMeta.topup_push_notified) {
    try {
      const sent = await sendPushToUser(tx.user_id, {
        title: 'Wallet Top-Up Confirmed',
        body: `${amountXaf.toLocaleString()} XAF has been added to your Social Vault balance.`,
        url: '/dashboard',
      });
      if (sent) {
        updatedMeta.topup_push_notified = true;
        metadataChanged = true;
      }
    } catch (err) {
      console.error('Top-up push notification failed:', err);
    }
  }

  if (!currentMeta.topup_email_notified) {
    try {
      const sent = await sendSuccessfulTopUpEmail({
        transId,
        amountXaf,
        clientEmail: profile?.email,
        clientName: profile?.full_name,
        newBalance:
          profile?.wallet_balance !== undefined && profile.wallet_balance !== null
            ? Number(profile.wallet_balance)
            : null,
        fapshiStatus,
      });

      if (sent) {
        updatedMeta.topup_email_notified = true;
        updatedMeta.topup_email_notified_at = new Date().toISOString();
        metadataChanged = true;
      }
    } catch (err) {
      console.error('Top-up email notification failed:', err);
    }
  }

  if (metadataChanged) {
    const { error } = await adminSupabase
      .from('transactions')
      .update({ metadata: updatedMeta })
      .eq('id', tx.id);

    if (error) {
      console.error('Failed to mark top-up notifications sent:', error);
    }
  }
}
