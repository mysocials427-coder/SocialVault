import * as webpushModule from 'web-push';
import { createAdminClient } from '@/lib/supabase/admin';

type PushSubscriptionPayload = {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
};

type WebPushClient = {
  setVapidDetails: (subject: string, publicKey: string, privateKey: string) => void;
  sendNotification: (subscription: PushSubscriptionPayload, payload?: string | Buffer) => Promise<unknown>;
};

function getWebPushClient(): WebPushClient | null {
  const mod = webpushModule as unknown as {
    default?: Partial<WebPushClient>;
    setVapidDetails?: WebPushClient['setVapidDetails'];
    sendNotification?: WebPushClient['sendNotification'];
  };

  const setVapidDetails = mod.setVapidDetails ?? mod.default?.setVapidDetails;
  const sendNotification = mod.sendNotification ?? mod.default?.sendNotification;

  if (typeof setVapidDetails !== 'function' || typeof sendNotification !== 'function') {
    console.error('Web Push client methods unavailable in web-push module.');
    return null;
  }

  return {
    setVapidDetails,
    sendNotification,
  };
}

let isConfigured = false;

function ensureVapidConfigured(client: WebPushClient): boolean {
  if (isConfigured) return true;
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@prosocialvault.com';

  if (!publicKey || !privateKey) {
    console.warn('Web Push skipped: VAPID keys are not configured.');
    return false;
  }

  client.setVapidDetails(subject, publicKey, privateKey);
  isConfigured = true;
  return true;
}

export async function sendPushToUser(
  userId: string,
  payload: { title: string; body: string; url?: string }
): Promise<boolean> {
  const client = getWebPushClient();
  if (!client || !ensureVapidConfigured(client)) return false;

  const adminSupabase = createAdminClient();
  const { data: subs, error } = await adminSupabase
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', userId);

  if (error) {
    console.error('Failed to load push subscriptions:', error);
    return false;
  }
  if (!subs || subs.length === 0) return false;

  const encodedPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/dashboard',
  });

  const deliveries = await Promise.all(
    subs.map(async (sub) => {
      try {
        await client.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          encodedPayload
        );
        return true;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          const { error: deleteError } = await adminSupabase
            .from('push_subscriptions')
            .delete()
            .eq('id', sub.id);
          if (deleteError) {
            console.error('Failed to remove expired push subscription:', deleteError);
          }
        } else {
          console.error('Web Push delivery error:', err);
        }
        return false;
      }
    })
  );

  return deliveries.some(Boolean);
}
