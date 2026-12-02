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

    // Allocate number from VoidMob first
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

    // Deduct price_xaf once number is allocated
    const nextBalance = currentBalance - priceXaf;
    const { data: debitedProfile, error: debitErr } = await adminSupabase
      .from('profiles')
      .update({ wallet_balance: nextBalance })
      .eq('id', user.id)
      .gte('wallet_balance', priceXaf)
      .select('wallet_balance')
      .single();

    if (debitErr || !debitedProfile) {
      return NextResponse.json(
        { error: 'Unable to deduct wallet balance for SMS order' },
        { status: 409 }
      );
    }

    const itemLabel = `${countryName} • ${serviceName} (SMS)`;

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
          charged_xaf: priceXaf,
          item_label: itemLabel,
          voidmob_verification: verification,
        },
      })
      .select('*')
      .single();

    if (insertErr || !createdOrder) {
      await adminSupabase
        .from('profiles')
        .update({ wallet_balance: Number(debitedProfile.wallet_balance) + priceXaf })
        .eq('id', user.id);

      return NextResponse.json(
        { error: insertErr?.message || 'Failed to save SMS order' },
        { status: 500 }
      );
    }

    await adminSupabase.from('transactions').insert({
      user_id: user.id,
      type: 'purchase',
      amount_xaf: priceXaf,
      status: 'completed',
      reference: providerOrderId,
      platform_name: serviceName,
      tier_label: countryName,
      buyer_email: user.email || null,
      description: itemLabel,
      metadata: {
        kind: 'sms_order',
        order_id: orderId,
        provider_order_id: providerOrderId,
        item_label: itemLabel,
      },
    });

    const updatedBalance = Number(debitedProfile.wallet_balance);
    return NextResponse.json({
      order: createdOrder,
      wallet_balance: updatedBalance,
      newBalance: updatedBalance,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Order creation failed' },
      { status: 502 }
    );
  }
}