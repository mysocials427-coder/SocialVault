'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ShieldCheck, Loader2, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import ForgotPasswordModal from '@/components/ForgotPasswordModal';

function AuthForm() {
  const searchParams = useSearchParams();
  const modeParam = searchParams.get('mode');
  const urlError = searchParams.get('error_description') || searchParams.get('error');

  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (modeParam === 'signup' || modeParam === 'login') {
      setMode(modeParam);
    }
  }, [modeParam]);

  useEffect(() => {
    if (urlError) {
      setError(decodeURIComponent(urlError).replace(/\+/g, ' '));
    }
  }, [urlError]);

  const redirectByProfile = async (
    supabase: ReturnType<typeof createClient>,
    userId: string
  ) => {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', userId)
      .single();

    if (profileError) {
      setError(`Signed in, but could not load profile: ${profileError.message}`);
      return;
    }

    if (profile?.is_suspended) {
      window.location.assign('/suspended');
      return;
    }

    const destination = profile?.role === 'admin' ? '/admin' : '/dashboard';
    window.location.assign(destination);
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      const supabase = createClient();
      const cleanEmail = email.trim();

      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
            data: { full_name: fullName.trim() },
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.session && data.user) {
          await redirectByProfile(supabase, data.user.id);
          return;
        }

        setMessage(
          'Account created. If email confirmation is enabled in Supabase, confirm your email first, then sign in.'
        );
        setMode('login');
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      if (data.user) {
        await redirectByProfile(supabase, data.user.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unexpected authentication error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md bg-[#0b0e14] border border-slate-800/90 rounded-2xl p-6 sm:p-8 shadow-2xl text-white">
      <div className="flex items-center justify-between mb-6">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-lg text-white">
          <span className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </span>
          <span>SocialVault</span>
        </Link>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-white">
          {mode === 'login' ? 'Welcome back' : 'Create an account'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {mode === 'login'
            ? 'Log in to your numbers and balance.'
            : 'Create your client account to manage numbers and balance.'}
        </p>
      </div>

      {error && (
        <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs sm:text-sm">
          {error}
        </div>
      )}

      {message && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs sm:text-sm">
          {message}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === 'signup' && (
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Jean Dupont"
              className="w-full px-3.5 py-3 rounded-xl bg-[#141821] border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-300 mb-1.5">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full px-3.5 py-3 rounded-xl bg-[#141821] border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-medium text-slate-300">Password</label>
            {mode === 'login' && (
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer"
              >
                Forgot?
              </button>
            )}
          </div>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="your password"
              className="w-full pl-3.5 pr-16 py-3 rounded-xl bg-[#141821] border border-slate-800 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-emerald-500"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPassword ? 'Hide' : 'Show'}</span>
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{mode === 'login' ? 'Sign in' : 'Create account'}</span>
        </button>
      </form>

      <div className="mt-4 text-center text-xs text-slate-400">
        {mode === 'login' ? (
          <>
            New here?{' '}
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
                setMessage(null);
              }}
              className="font-medium text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer"
            >
              Create an account
            </button>
          </>
        ) : (
          <>
            Already have an account?{' '}
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setMessage(null);
              }}
              className="font-medium text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer"
            >
              Sign in
            </button>
          </>
        )}
      </div>

      <ForgotPasswordModal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        defaultEmail={email}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-screen bg-[#07090e] flex items-center justify-center px-4 py-8">
      <Suspense fallback={<div className="text-slate-400 text-sm">Loading...</div>}>
        <AuthForm />
      </Suspense>
    </div>
  );
}