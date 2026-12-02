import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

async function isAuthorizedAdmin(userId: string, email?: string | null) {
  const adminSupabase = createAdminClient();
  const { data: profile } = await adminSupabase
    .from('profiles')
    .select('role, is_admin')
    .eq('id', userId)
    .maybeSingle();

  const role = String(profile?.role || '').toLowerCase();
  const adminEmails = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  return (
    Boolean(profile?.is_admin) ||
    role === 'admin' ||
    (email ? adminEmails.includes(email.toLowerCase()) : false)
  );
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isAuthorizedAdmin(user.id, user.email))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const adminSupabase = createAdminClient();
  const { data, error } = await adminSupabase
    .from('sms_service_pricing')
    .select('*')
    .order('country_name', { ascending: true })
    .order('service_name', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ prices: data || [] });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !(await isAuthorizedAdmin(user.id, user.email))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const countryCode = String(body.countryCode || '').trim().toUpperCase();
  const countryName = String(body.countryName || countryCode).trim();
  const serviceCode = String(body.serviceCode || '').trim().toLowerCase();
  const serviceName = String(body.serviceName || serviceCode).trim();
  const retailPriceXaf = Number(body.retailPriceXaf);
  const isActive = body.isActive === undefined ? true : Boolean(body.isActive);

  if (!countryCode || !serviceCode || !Number.isFinite(retailPriceXaf) || retailPriceXaf <= 0) {
    return NextResponse.json(
      { error: 'countryCode, serviceCode, and positive retailPriceXaf are required' },
      { status: 400 }
    );
  }

  const adminSupabase = createAdminClient();
  const { data, error } = await adminSupabase
    .from('sms_service_pricing')
    .upsert(
      {
        country_code: countryCode,
        country_name: countryName,
        service_code: serviceCode,
        service_name: serviceName,
        retail_price_xaf: Math.round(retailPriceXaf),
        is_active: isActive,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'country_code,service_code' }
    )
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ price: data });
}