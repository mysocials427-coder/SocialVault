import { NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { createVoidMobVerification } from '@/lib/voidmob';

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
    const countryCode = String(body.countryCode || '').trim().toUpperCase();
    const serviceCode = String(body.serviceCode || '').trim().toLowerCase();
    const server =
      typeof body.server === 'string' && body.server.trim() ? body.server.trim() : undefined;

    if (!countryCode || !serviceCode) {
      return NextResponse.json(
        { error: 'countryCode and serviceCode are required' },
        { status: 400 }
      );
    }

    const adminSupabase = createAdminClient();

    const { data: pricingRow, error: pricingErr } = await adminSupabase
      .from('sms_service_pricing')
      .select('country_name, service_name, retail_price_xaf, is_active')
      .eq('country_code', countryCode)
      .eq('service_code', serviceCode)
      .maybeSingle();

    if (pricingErr || !pricingRow || !pricingRow.is_active) {
      return NextResponse.json(
        { error: 'Pricing not configured or service unavailable for this country' },
        { status: 400 }
      );
    }

    const priceXaf = Number(pricingRow.retail_price_xaf);
    if (!Number.isFinite(priceXaf) || priceXaf <= 0) {
      return NextResponse.json({ error: 'Invalid XAF price configured' }, { status: 400 });
    }

    // Check wallet_balance on public.profiles before renting
    const { data: profileRow, error: profileErr } = await adminSupabase
      .from('profiles')
      .select('wallet_balance')
      .eq('id', user.id)
      .maybeSingle();

    if (profileErr || !profileRow) {
      return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
    }

    const currentBalance = Number(profileRow.wallet_balance ?? 0);
    if (currentBalance < priceXaf) {
      return NextResponse.json(
        { error: `Insufficient wallet balance (${currentBalance} XAF < ${priceXaf} XAF)` },
        { status: 400 }
      );
    }

    const countryName = String(pricingRow.country_name || body.countryName || countryCode).trim();
    const serviceName = String(pricingRow.service_name || body.serviceName || serviceCode).trim();
    const orderId = crypto.randomUUID();

    // Allocate number from VoidMob first — do NOT debit user wallet until SMS code arrives
    const verification = await createVoidMobVerification({
      country: countryCode,
      service: serviceCode,
      idempotencyKey: orderId,
    });

    const providerOrderId = String(verification.id || '').trim();
    const phoneNumber = String(verification.phone_number || '').trim();

    if (!providerOrderId || !phoneNumber) {
      return NextResponse.json(
        { error: `No SMS number returned for ${countryCode} (${serviceCode})` },
        { status: 502 }
      );
    }

    const { data: createdOrder, error: insertErr } = await adminSupabase
      .from('sms_number_orders')
      .insert({
        id: orderId,
        user_id: user.id,
        country_code: countryCode,
        country_name: countryName,
        service_code: serviceCode,
        service_name: serviceName,
        price_xaf: priceXaf,
        status: 'pending',
        provider_order_id: providerOrderId,
        phone_number: phoneNumber,
        expires_at:
          verification.expires_at || new Date(Date.now() + 20 * 60 * 1000).toISOString(),
        metadata: {
          kind: 'sms',
          server: server || null,
          item_label: `${countryName} • ${serviceName} (SMS)`,
          voidmob_verification: verification,
        },
      })
      .select('*')
      .single();

    if (insertErr || !createdOrder) {
      return NextResponse.json(
        { error: insertErr?.message || 'Failed to save SMS order' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      order: createdOrder,
      wallet_balance: currentBalance,
      newBalance: currentBalance,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Order creation failed' },
      { status: 502 }
    );
  }
}