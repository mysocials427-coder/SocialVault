import crypto from 'node:crypto';

const DEFAULT_BASE_URL = 'https://dashboard.voidmob.com/api/v1';

export interface VoidMobCountry {
  code: string;
  name: string;
}

export interface VoidMobVerification {
  id: string;
  display_id?: string | null;
  status: 'waiting_for_code' | 'code_received' | 'cancelled' | 'expired' | 'failed';
  phone_number: string;
  service_id: string | null;
  service_name: string;
  charged_price_cents: number;
  pricing_source?: string;
  expires_at: string;
  can_cancel: boolean;
  created_at: string;
  code?: string;
  code_received_at?: string;
  reuse_counter?: number;
  allow_reuse?: boolean;
  allow_paid_reuse?: boolean;
  paid_reuse_price_cents?: number;
}

export interface VoidMobService {
  id: string;
  name: string;
  icon_url: string;
  quoted_price_cents: number;
  price_ceiling_cents: number;
  available: boolean;
  base_price_cents?: number;
  discount_source?: string;
  ltr_3d_price_cents?: number;
  ltr_7d_price_cents?: number;
  ltr_14d_price_cents?: number;
  ltr_30d_price_cents?: number;
}

export interface VoidMobMessage {
  code: string | null;
  text: string;
  received_at: string;
}

const DEFAULT_COUNTRIES: VoidMobCountry[] = [
  { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' },
  { code: 'HK', name: 'Hong Kong' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'IT', name: 'Italy' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
  { code: 'CA', name: 'Canada' },
  { code: 'FR', name: 'France' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'ES', name: 'Spain' },
  { code: 'BR', name: 'Brazil' },
  { code: 'PH', name: 'Philippines' },
  { code: 'VN', name: 'Vietnam' },
  { code: 'IN', name: 'India' },
  { code: 'NG', name: 'Nigeria' },
  { code: 'KE', name: 'Kenya' },
  { code: 'ZA', name: 'South Africa' },
  { code: 'EG', name: 'Egypt' },
  { code: 'MA', name: 'Morocco' },
  { code: 'CM', name: 'Cameroon' },
];

function getConfig() {
  const rawKey = (process.env.VOIDMOB_API_KEY || '').trim();
  const apiKey = rawKey
    .replace(/^['"]|['"]$/g, '')
    .replace(/^Bearer\s+/i, '')
    .trim();

  const baseUrl = (process.env.VOIDMOB_BASE_URL || DEFAULT_BASE_URL)
    .trim()
    .replace(/^['"]|['"]$/g, '')
    .replace(/\/+$/, '');

  const authMode = (process.env.VOIDMOB_AUTH_MODE || 'bearer').trim().toLowerCase();

  if (!apiKey) {
    throw new Error('Missing VOIDMOB_API_KEY in environment');
  }
  return { apiKey, baseUrl, authMode };
}

function extractApiError(parsed: unknown, fallback: string): string {
  if (typeof parsed === 'object' && parsed !== null) {
    const rec = parsed as Record<string, unknown>;
    const errObj =
      typeof rec.error === 'object' && rec.error !== null
        ? (rec.error as Record<string, unknown>)
        : null;

    const code = typeof errObj?.code === 'string' ? errObj.code : '';
    const message =
      (typeof errObj?.message === 'string' && errObj.message) ||
      (typeof rec.message === 'string' && rec.message) ||
      (typeof rec.detail === 'string' && rec.detail) ||
      (typeof rec.msg === 'string' && rec.msg) ||
      (typeof rec.error === 'string' && rec.error) ||
      '';

    if (code && message) return `${code}: ${message}`;
    if (message.trim()) return message.trim();
    if (typeof rec.raw === 'string' && rec.raw.trim()) {
      return `${fallback}: ${rec.raw.trim().slice(0, 200)}`;
    }
  }
  return fallback;
}

async function voidmobRequest<T = Record<string, unknown>>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const { apiKey, baseUrl, authMode } = getConfig();
  const url = `${baseUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const authHeaders: Record<string, string> =
    authMode === 'x-api-key'
      ? { 'X-API-Key': apiKey }
      : { Authorization: `Bearer ${apiKey}` };

  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(init.headers || {}),
      },
    });
  } catch (err) {
    const causeMsg =
      err instanceof Error && err.cause instanceof Error ? err.cause.message : '';
    const baseMsg = err instanceof Error ? err.message : 'Network request failed';
    throw new Error(`VoidMob network error (${url}): ${baseMsg}${causeMsg ? ` — ${causeMsg}` : ''}`);
  }

  const text = await res.text();
  let parsed: unknown = {};
  try {
    parsed = text ? JSON.parse(text) : {};
  } catch {
    parsed = { raw: text };
  }

  if (!res.ok) {
    const redirectedNote = res.url && res.url !== url ? ` (redirected to ${res.url})` : '';
    console.error('[VoidMob Error]', {
      status: res.status,
      url,
      finalUrl: res.url,
      authMode,
      keyLength: apiKey.length,
      body: text.slice(0, 500),
    });
    throw new Error(extractApiError(parsed, `VoidMob HTTP ${res.status}${redirectedNote}`));
  }

  if (typeof parsed === 'object' && parsed !== null) {
    const rec = parsed as Record<string, unknown>;
    if (rec.success === false || String(rec.status || '').toLowerCase() === 'error') {
      throw new Error(extractApiError(parsed, 'VoidMob returned an error response'));
    }
  }

  return parsed as T;
}

export async function listVoidMobCountries(): Promise<VoidMobCountry[]> {
  return DEFAULT_COUNTRIES;
}

export async function listVoidMobServices(
  countryCode = 'us',
  query?: string
): Promise<VoidMobService[]> {
  const params = new URLSearchParams();
  params.set('country', (countryCode || 'us').trim().toLowerCase());
  if (query && query.trim()) {
    params.set('q', query.trim());
  }

  const res = await voidmobRequest<{
    success: boolean;
    data: {
      country: string;
      services: VoidMobService[];
      fetched_at: string;
    };
  }>(`/services?${params.toString()}`);

  return res.data.services;
}

async function resolveVoidMobService(
  countryCode: string,
  serviceInput: string
): Promise<{ serviceId: string; available: boolean | null }> {
  const raw = serviceInput.trim();
  const lower = raw.toLowerCase();

  try {
    const services = await listVoidMobServices(countryCode);
    const exactId = services.find((s) => s.id.toLowerCase() === lower);
    if (exactId) {
      return { serviceId: exactId.id, available: exactId.available };
    }

    const stripped = lower.replace(/^svc_/, '');
    const matchBySlugOrName = services.find(
      (s) =>
        s.id.toLowerCase() === `svc_${stripped}` ||
        s.id.toLowerCase() === stripped ||
        s.name.toLowerCase() === lower ||
        s.name.toLowerCase() === stripped
    );
    if (matchBySlugOrName) {
      return { serviceId: matchBySlugOrName.id, available: matchBySlugOrName.available };
    }
  } catch {
    // Fall back to direct service ID normalization if /services lookup fails
  }

  const clean = lower.replace(/[^a-z0-9_]/g, '_');
  return {
    serviceId: clean.startsWith('svc_') ? clean : `svc_${clean}`,
    available: null,
  };
}

export async function createVoidMobVerification(params: {
  country: string;
  service: string;
  maxPriceCents?: number;
  idempotencyKey?: string;
}): Promise<VoidMobVerification> {
  const country = (params.country || 'us').trim().toLowerCase();
  const resolved = await resolveVoidMobService(country, params.service);

  if (resolved.available === false) {
    throw new Error(`Service "${params.service}" is currently unavailable for country "${country.toUpperCase()}"`);
  }

  const body: Record<string, unknown> = {
    service_id: resolved.serviceId,
    country,
  };

  if (
    typeof params.maxPriceCents === 'number' &&
    Number.isInteger(params.maxPriceCents) &&
    params.maxPriceCents > 0
  ) {
    body.max_price_cents = params.maxPriceCents;
  }

  const res = await voidmobRequest<{
    success: boolean;
    data: { verification: VoidMobVerification };
  }>('/verifications', {
    method: 'POST',
    headers: {
      'Idempotency-Key': params.idempotencyKey || crypto.randomUUID(),
    },
    body: JSON.stringify(body),
  });

  return res.data.verification;
}

export async function getVoidMobVerification(
  verificationId: string
): Promise<VoidMobVerification> {
  const res = await voidmobRequest<{
    success: boolean;
    data: { verification: VoidMobVerification };
  }>(`/verifications/${encodeURIComponent(verificationId)}`);

  return res.data.verification;
}

export async function listVoidMobVerifications(params?: {
  status?: 'waiting_for_code' | 'code_received' | 'cancelled' | 'expired';
  limit?: number;
  cursor?: string;
}): Promise<{
  verifications: VoidMobVerification[];
  hasMore: boolean;
  nextCursor: string | null;
}> {
  const search = new URLSearchParams();
  if (params?.status) search.set('status', params.status);
  if (typeof params?.limit === 'number') search.set('limit', String(params.limit));
  if (params?.cursor) search.set('cursor', params.cursor);

  const query = search.toString() ? `?${search.toString()}` : '';
  const res = await voidmobRequest<{
    success: boolean;
    data: VoidMobVerification[];
    has_more?: boolean;
    next_cursor?: string | null;
  }>(`/verifications${query}`);

  return {
    verifications: res.data || [],
    hasMore: Boolean(res.has_more),
    nextCursor: res.next_cursor ?? null,
  };
}

export async function getVoidMobVerificationMessages(
  verificationId: string
): Promise<VoidMobMessage[]> {
  const res = await voidmobRequest<{
    success: boolean;
    data: { messages: VoidMobMessage[] };
  }>(`/verifications/${encodeURIComponent(verificationId)}/messages`);

  return res.data.messages || [];
}

export async function cancelVoidMobVerification(
  verificationId: string,
  idempotencyKey?: string
) {
  return voidmobRequest<{
    success: boolean;
    data: {
      verification: {
        id: string;
        status: string;
        refunded_cents?: number;
      };
    };
  }>(`/verifications/${encodeURIComponent(verificationId)}/cancel`, {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey || crypto.randomUUID(),
    },
  });
}

export async function completeVoidMobVerification(
  verificationId: string,
  idempotencyKey?: string
) {
  return voidmobRequest<{
    success: boolean;
    data: {
      verification: {
        id: string;
        status: string;
      };
    };
  }>(`/verifications/${encodeURIComponent(verificationId)}/complete`, {
    method: 'POST',
    headers: {
      'Idempotency-Key': idempotencyKey || crypto.randomUUID(),
    },
  });
}