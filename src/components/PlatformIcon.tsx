'use client';

import React from 'react';
import { Phone, Shield, Globe, MessageSquare } from 'lucide-react';

export const PLATFORM_ICON_PRESETS: { key: string; label: string }[] = [
  { key: 'facebook', label: 'Facebook' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'tiktok', label: 'TikTok' },
  { key: 'snapchat', label: 'Snapchat' },
  { key: 'x', label: 'X (Twitter)' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'discord', label: 'Discord' },
  { key: 'linkedin', label: 'LinkedIn' },
  { key: 'reddit', label: 'Reddit' },
  { key: 'quora', label: 'Quora' },
  { key: 'whatsapp', label: 'WhatsApp' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'google-voice', label: 'Google Voice' },
  { key: 'express-vpn', label: 'Express VPN' },
  { key: 'windscribe-vpn', label: 'Windscribe VPN' },
  { key: 'text-plus', label: 'Text Plus' },
  { key: 'netflix', label: 'Netflix' },
  { key: 'spotify', label: 'Spotify' },
  { key: 'custom-globe', label: 'Generic App / Globe' },
];

interface PlatformIconProps {
  name: string;
  iconKey?: string | null;
  iconUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export default function PlatformIcon({
  name,
  iconKey,
  iconUrl,
  size = 'md',
}: PlatformIconProps) {
  const dimensions =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl text-sm'
      : size === 'lg'
        ? 'w-14 h-14 rounded-2xl text-2xl'
        : 'w-12 h-12 rounded-2xl text-xl';

  if (iconUrl && iconUrl.trim()) {
    return (
      <div
        className={`${dimensions} overflow-hidden bg-slate-900 border border-white/10 flex items-center justify-center shadow-md shrink-0`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={iconUrl.trim()}
          alt={name}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const key = (iconKey || name || '').trim().toLowerCase();

  if (key.includes('facebook')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center text-white font-black text-2xl shadow-md shrink-0`}
      >
        f
      </div>
    );
  }
  if (key.includes('instagram')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-tr from-amber-500 via-pink-600 to-purple-700 flex items-center justify-center text-white font-extrabold text-xs shadow-md shrink-0`}
      >
        IG
      </div>
    );
  }
  if (key.includes('tiktok')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-slate-800 via-zinc-900 to-cyan-950 border border-cyan-400/30 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        ♪
      </div>
    );
  }
  if (key.includes('snapchat')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-yellow-400 to-amber-500 flex items-center justify-center text-slate-950 font-black text-xl shadow-md shrink-0`}
      >
        👻
      </div>
    );
  }
  if (key === 'x' || key.includes('twitter')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-zinc-800 to-black border border-white/15 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        𝕏
      </div>
    );
  }
  if (key.includes('telegram')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        ✈
      </div>
    );
  }
  if (key.includes('discord')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-indigo-500 to-violet-700 flex items-center justify-center text-white shadow-md shrink-0`}
      >
        <MessageSquare className="w-6 h-6" />
      </div>
    );
  }
  if (key.includes('linkedin')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-sky-600 to-blue-800 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        in
      </div>
    );
  }
  if (key.includes('reddit')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-orange-500 to-red-700 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        r/
      </div>
    );
  }
  if (key.includes('quora')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-red-600 to-rose-900 flex items-center justify-center text-white font-black text-2xl shadow-md shrink-0`}
      >
        Q
      </div>
    );
  }
  if (key.includes('whatsapp')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center text-white shadow-md shrink-0`}
      >
        <Phone className="w-6 h-6" />
      </div>
    );
  }
  if (key.includes('youtube')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-red-600 to-red-800 flex items-center justify-center text-white font-black text-lg shadow-md shrink-0`}
      >
        ▶
      </div>
    );
  }
  if (key.includes('google-voice') || key.includes('google voice') || key.includes('voice')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-emerald-500 to-green-700 flex items-center justify-center text-white shadow-md shrink-0`}
      >
        <Phone className="w-6 h-6" />
      </div>
    );
  }
  if (key.includes('windscribe')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-blue-600 to-indigo-800 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        W
      </div>
    );
  }
  if (key.includes('vpn') || key.includes('express')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-rose-600 to-red-900 flex items-center justify-center text-white shadow-md shrink-0`}
      >
        <Shield className="w-6 h-6" />
      </div>
    );
  }
  if (key.includes('text-plus') || key.includes('text plus') || key.includes('textplus')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center text-white font-black text-xl shadow-md shrink-0`}
      >
        t+
      </div>
    );
  }
  if (key.includes('netflix')) {
    return (
      <div
        className={`${dimensions} bg-zinc-950 border border-red-600/40 flex items-center justify-center text-red-600 font-black text-xl shadow-md shrink-0`}
      >
        N
      </div>
    );
  }
  if (key.includes('spotify')) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-green-500 to-emerald-700 flex items-center justify-center text-slate-950 font-black text-xl shadow-md shrink-0`}
      >
        S
      </div>
    );
  }

  const initials = (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (initials) {
    return (
      <div
        className={`${dimensions} bg-gradient-to-br from-emerald-500/35 to-slate-800 border border-emerald-500/40 flex items-center justify-center text-emerald-200 font-black tracking-tight shadow-md shrink-0`}
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`${dimensions} bg-gradient-to-br from-emerald-500/30 to-slate-800 border border-emerald-500/30 flex items-center justify-center text-emerald-300 shadow-md shrink-0`}
    >
      <Globe className="w-6 h-6" />
    </div>
  );
}