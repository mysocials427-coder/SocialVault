'use client';

import { useMemo, useState } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';

export interface SmsCountryOption {
  code: string;
  name: string;
}

export interface SmsServiceOption {
  code: string;
  name: string;
}

export const VOIDMOB_SMS_COUNTRIES: SmsCountryOption[] = [
  { code: 'AU', name: 'Australia' },
  { code: 'DE', name: 'Germany' },
  { code: 'HK', name: 'Hong Kong' },
  { code: 'ID', name: 'Indonesia' },
  { code: 'IT', name: 'Italy' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'US', name: 'United States' },
].sort((a, b) => a.name.localeCompare(b.name));

export const VOIDMOB_SMS_SERVICES: SmsServiceOption[] = [
  { code: 'amazon', name: 'Amazon' },
  { code: 'apple', name: 'Apple' },
  { code: 'bumble', name: 'Bumble' },
  { code: 'claude', name: 'Claude' },
  { code: 'craigslist', name: 'Craigslist' },
  { code: 'discord', name: 'Discord' },
  { code: 'ebay', name: 'eBay' },
  { code: 'etsy', name: 'Etsy' },
  { code: 'facebook', name: 'Facebook' },
  { code: 'google', name: 'Google' },
  { code: 'grindr', name: 'Grindr' },
  { code: 'hinge', name: 'Hinge' },
  { code: 'instagram', name: 'Instagram' },
  { code: 'linkedin', name: 'LinkedIn' },
  { code: 'microsoft', name: 'Microsoft' },
  { code: 'openai', name: 'OpenAI' },
  { code: 'signal', name: 'Signal' },
  { code: 'steam', name: 'Steam' },
  { code: 'telegram', name: 'Telegram' },
  { code: 'tiktok', name: 'TikTok' },
  { code: 'tinder', name: 'Tinder' },
  { code: 'twitch', name: 'Twitch' },
  { code: 'vinted', name: 'Vinted' },
  { code: 'whatsapp', name: 'WhatsApp' },
  { code: 'x', name: 'X (Twitter)' },
].sort((a, b) => a.name.localeCompare(b.name));

interface SearchableDropdownProps<T> {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  items: T[];
  value: string;
  getKey: (item: T) => string;
  getLabel: (item: T) => string;
  getSubLabel?: (item: T) => string;
  onSelect: (item: T) => void;
}

function SearchableDropdown<T>({
  label,
  placeholder,
  searchPlaceholder,
  items,
  value,
  getKey,
  getLabel,
  getSubLabel,
  onSelect,
}: SearchableDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const main = getLabel(item).toLowerCase();
      const sub = getSubLabel ? getSubLabel(item).toLowerCase() : '';
      return main.includes(q) || sub.includes(q);
    });
  }, [items, query, getLabel, getSubLabel]);

  return (
    <div className="relative">
      <label className="block text-xs text-slate-400 mb-1">{label}</label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-sm text-white flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <span className={value ? 'text-white truncate' : 'text-slate-500 truncate'}>
          {value || placeholder}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute z-30 mt-1.5 w-full rounded-xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden">
          <div className="p-2 border-b border-slate-800 flex items-center gap-2 bg-slate-950">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/60">
            {filtered.length === 0 ? (
              <div className="px-3.5 py-3 text-xs text-slate-400">
                No match in list. You can still type directly into the fields below.
              </div>
            ) : (
              filtered.map((item) => {
                const sub = getSubLabel ? getSubLabel(item) : '';
                return (
                  <button
                    key={getKey(item)}
                    type="button"
                    onClick={() => {
                      onSelect(item);
                      setOpen(false);
                      setQuery('');
                    }}
                    className="w-full px-3.5 py-2 text-left hover:bg-slate-800/80 flex items-center justify-between gap-2 text-xs cursor-pointer"
                  >
                    <span className="font-medium text-white truncate">{getLabel(item)}</span>
                    {sub && <span className="font-mono text-[11px] text-emerald-400 shrink-0">{sub}</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface SmsServiceSelectorProps {
  countryCode: string;
  countryName: string;
  serviceCode: string;
  serviceName: string;
  onChangeCountry: (code: string, name: string) => void;
  onChangeService: (code: string, name: string) => void;
}

export default function SmsServiceSelector({
  countryCode,
  countryName,
  serviceCode,
  serviceName,
  onChangeCountry,
  onChangeService,
}: SmsServiceSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <SearchableDropdown
          label="Quick Pick Country (A–Z)"
          placeholder="Search & select country..."
          searchPlaceholder="Type country name or code (e.g., US, United Kingdom)..."
          items={VOIDMOB_SMS_COUNTRIES}
          value={countryName ? `${countryName}${countryCode ? ` (${countryCode})` : ''}` : ''}
          getKey={(c) => c.code}
          getLabel={(c) => c.name}
          getSubLabel={(c) => c.code}
          onSelect={(c) => onChangeCountry(c.code, c.name)}
        />

        <SearchableDropdown
          label="Quick Pick Service (A–Z)"
          placeholder="Search & select service..."
          searchPlaceholder="Type service name or code (e.g., whatsapp, telegram)..."
          items={VOIDMOB_SMS_SERVICES}
          value={serviceName ? `${serviceName}${serviceCode ? ` (${serviceCode})` : ''}` : ''}
          getKey={(s) => s.code}
          getLabel={(s) => s.name}
          getSubLabel={(s) => s.code}
          onSelect={(s) => onChangeService(s.code, s.name)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Country Code</label>
          <input
            type="text"
            required
            maxLength={8}
            placeholder="e.g., US"
            value={countryCode}
            onChange={(e) => onChangeCountry(e.target.value.toUpperCase(), countryName)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm uppercase text-white"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Country Name</label>
          <input
            type="text"
            required
            placeholder="e.g., United States"
            value={countryName}
            onChange={(e) => onChangeCountry(countryCode, e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Service Code</label>
          <input
            type="text"
            required
            placeholder="e.g., whatsapp"
            value={serviceCode}
            onChange={(e) => onChangeService(e.target.value.toLowerCase(), serviceName)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm lowercase text-white"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">Service Name</label>
          <input
            type="text"
            required
            placeholder="e.g., WhatsApp"
            value={serviceName}
            onChange={(e) => onChangeService(serviceCode, e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
          />
        </div>
      </div>
    </div>
  );
}