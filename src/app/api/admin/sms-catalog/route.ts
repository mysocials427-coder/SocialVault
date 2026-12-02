import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { listVoidMobCountries, listVoidMobServices } from '@/lib/voidmob';

export interface CatalogOption {
  code: string;
  name: string;
}

function extractCollection(raw: unknown, preferredKeys: string[]): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (typeof raw !== 'object' || raw === null) return [];

  const rec = raw as Record<string, unknown>;
  for (const key of preferredKeys) {
    if (Array.isArray(rec[key])) return rec[key] as unknown[];
  }

  if (typeof rec.data === 'object' && rec.data !== null) {
    const dataRec = rec.data as Record<string, unknown>;
    for (const key of preferredKeys) {
      if (Array.isArray(dataRec[key])) return dataRec[key] as unknown[];
    }
    if (Array.isArray(rec.data)) return rec.data;
  }

  return [];
}

function normalizeCountries(raw: unknown): CatalogOption[] {
  const list = extractCollection(raw, ['countries', 'items', 'data']);
  const map = new Map<string, CatalogOption>();

  if (Array.isArray(list)) {
    for (const entry of list) {
      if (typeof entry === 'string') {
        const code = entry.trim().toUpperCase();
        if (code) map.set(code, { code, name: code });
        continue;
      }

      if (typeof entry === 'object' && entry !== null) {
        const item = entry as Record<string, unknown>;
        const code = String(
          item.code ?? item.country_code ?? item.iso ?? item.iso2 ?? item.id ?? ''
        )
          .trim()
          .toUpperCase();
        const name = String(
          item.name ?? item.country_name ?? item.title ?? item.label ?? code
        ).trim();

        if (code) {
          map.set(code, { code, name: name || code });
        }
      }
    }
  } else if (typeof raw === 'object' && raw !== null) {
    const container =
      typeof (raw as Record<string, unknown>).data === 'object' &&
      (raw as Record<string, unknown>).data !== null &&
      !Array.isArray((raw as Record<string, unknown>).data)
        ? ((raw as Record<string, unknown>).data as Record<string, unknown>)
        : (raw as Record<string, unknown>);

    for (const [k, v] of Object.entries(container)) {
      if (['success', 'status', 'message', 'error'].includes(k)) continue;
      const code = k.trim().toUpperCase();
      if (!code) continue;
      if (typeof v === 'string') {
        map.set(code, { code, name: v.trim() || code });
      } else if (typeof v === 'object' && v !== null) {
        const obj = v as Record<string, unknown>;
        const name = String(obj.name ?? obj.country_name ?? obj.title ?? code).trim();
        map.set(code, { code, name: name || code });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

function normalizeServices(raw: unknown): CatalogOption[] {
  const list = extractCollection(raw, ['services', 'items', 'data']);
  const map = new Map<string, CatalogOption>();

  if (Array.isArray(list)) {
    for (const entry of list) {
      if (typeof entry === 'string') {
        const code = entry.trim().toLowerCase();
        if (code) map.set(code, { code, name: code });
        continue;
      }

      if (typeof entry === 'object' && entry !== null) {
        const item = entry as Record<string, unknown>;
        const code = String(
          item.code ?? item.service_code ?? item.slug ?? item.id ?? ''
        )
          .trim()
          .toLowerCase();
        const name = String(
          item.name ?? item.service_name ?? item.title ?? item.label ?? code
        ).trim();

        if (code) {
          map.set(code, { code, name: name || code });
        }
      }
    }
  } else if (typeof raw === 'object' && raw !== null) {
    const container =
      typeof (raw as Record<string, unknown>).data === 'object' &&
      (raw as Record<string, unknown>).data !== null &&
      !Array.isArray((raw as Record<string, unknown>).data)
        ? ((raw as Record<string, unknown>).data as Record<string, unknown>)
        : (raw as Record<string, unknown>);

    for (const [k, v] of Object.entries(container)) {
      if (['success', 'status', 'message', 'error'].includes(k)) continue;
      const code = k.trim().toLowerCase();
      if (!code) continue;
      if (typeof v === 'string') {
        map.set(code, { code, name: v.trim() || code });
      } else if (typeof v === 'object' && v !== null) {
        const obj = v as Record<string, unknown>;
        const name = String(obj.name ?? obj.service_name ?? obj.title ?? code).trim();
        map.set(code, { code, name: name || code });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .single();

    if (profileError || !profile || profile.is_suspended || profile.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden: admin access required' }, { status: 403 });
    }

    const countryParam = (req.nextUrl.searchParams.get('country') || '').trim().toUpperCase();

    const [countriesResult, servicesResult] = await Promise.allSettled([
      listVoidMobCountries(),
      listVoidMobServices(countryParam || undefined),
    ]);

    const countries =
      countriesResult.status === 'fulfilled' ? normalizeCountries(countriesResult.value) : [];
    const services =
      servicesResult.status === 'fulfilled' ? normalizeServices(servicesResult.value) : [];

    const warnings: string[] = [];
    if (countriesResult.status === 'rejected') {
      warnings.push(
        countriesResult.reason instanceof Error
          ? countriesResult.reason.message
          : 'Failed to load VoidMob countries'
      );
    }
    if (servicesResult.status === 'rejected') {
      warnings.push(
        servicesResult.reason instanceof Error
          ? servicesResult.reason.message
          : 'Failed to load VoidMob services'
      );
    }

    return NextResponse.json({
      country: countryParam || null,
      countries,
      services,
      warnings,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load SMS catalog' },
      { status: 500 }
    );
  }
}