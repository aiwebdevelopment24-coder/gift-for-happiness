import React, { useState } from 'react';
import { BookOpen, ShieldCheck, Store, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { SiteSettings } from '../types';
import { ADMIN_EMAIL } from '../types';

interface AuthScreenProps {
  siteSettings: SiteSettings;
  isAdminMode: boolean;
  supabaseReady: boolean;
  authError: string | null;
  authNotice: string | null;
  busy: boolean;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSellerSignUp: (payload: {
    name: string;
    email: string;
    password: string;
    phone: string;
    shopName: string;
  }) => Promise<void>;
}

export function AuthScreen({
  siteSettings,
  isAdminMode,
  supabaseReady,
  authError,
  authNotice,
  busy,
  onSignIn,
  onSellerSignUp
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseReady) return;
    if (mode === 'signin') {
      await onSignIn(email.trim(), password);
    } else {
      await onSellerSignUp({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim(),
        shopName: shopName.trim()
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#faf7f0] islamic-pattern-light text-stone-900 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#e6dfd0] shadow-xl overflow-hidden">
        {/* Top Emerald & Gold Accent Bar */}
        <div className="h-2 bg-[#0d5c3f] border-b border-[#c9a227]" />

        {/* Prominent Brand Header on White/Ivory Card */}
        <div className="bg-white islamic-pattern-light px-6 pt-7 pb-6 text-center space-y-3 border-b border-[#ece5d5]">
          <p
            dir="rtl"
            lang="ar"
            className="font-arabic text-xl sm:text-2xl font-bold text-[#0d5c3f] tracking-wide"
          >
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
          <div className="gold-hairline max-w-[180px] mx-auto" />
          <div className="flex flex-col items-center space-y-2.5 pt-1">
            <div className="w-16 h-16 rounded-2xl bg-[#0d5c3f] border-2 border-[#c9a227] text-[#c9a227] flex items-center justify-center shadow-md overflow-hidden">
              {siteSettings.logoUrl ? (
                <img
                  src={siteSettings.logoUrl}
                  alt={siteSettings.siteName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <BookOpen className="w-8 h-8" />
              )}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#083b28] tracking-tight leading-tight">
                {siteSettings.siteName}
              </h1>
              <p className="text-sm font-medium text-stone-700 mt-1">{siteSettings.tagline}</p>
            </div>
            {isAdminMode && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#0d5c3f] border border-[#c9a227] text-white text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-[#c9a227]" /> Admin Sign In ({ADMIN_EMAIL})
              </span>
            )}
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {!supabaseReady && (
            <div className="p-4 rounded-2xl bg-[#faf7f0] border border-[#c9a227]/60 text-stone-900 text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-[#083b28]">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#c9a227]" />
                <span>Supabase connection is not configured in this environment</span>
              </div>
              <p className="leading-relaxed text-stone-700">
                Add <code className="font-mono font-semibold text-stone-900">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code className="font-mono font-semibold text-stone-900">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in environment settings to connect to your live Supabase database.
              </p>
            </div>
          )}

          {!isAdminMode && (
            <div className="grid grid-cols-2 p-1 bg-[#f4efe4] rounded-2xl text-xs font-bold border border-[#e6dfd0]">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className={`py-2.5 rounded-xl transition-all cursor-pointer ${
                  mode === 'signin'
                    ? 'bg-[#0d5c3f] text-white shadow-sm'
                    : 'text-stone-700 hover:text-[#0d5c3f]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-[#0d5c3f] text-white shadow-sm'
                    : 'text-stone-700 hover:text-[#0d5c3f]'
                }`}
              >
                <Store className="w-3.5 h-3.5" /> Seller Sign Up
              </button>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-medium flex items-start gap-2.5 leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
              <span>{authError}</span>
            </div>
          )}

          {authNotice && (
            <div
              role="status"
              className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-[#083b28] text-xs font-medium flex items-start gap-2.5 leading-relaxed"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0d5c3f]" />
              <span>{authNotice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && !isAdminMode && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-stone-800 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rafsan Chowdhury"
                    className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm text-stone-900 placeholder:text-stone-600 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-800 mb-1">Phone Number</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm font-mono text-stone-900 placeholder:text-stone-600 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-800 mb-1">Shop Name</label>
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder="Optional now"
                      className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm text-stone-900 placeholder:text-stone-600 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-800 mb-1">Email Address</label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={isAdminMode ? ADMIN_EMAIL : 'seller@example.com'}
                className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm text-stone-900 placeholder:text-stone-600 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-800 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password (min 6 characters)"
                className="w-full px-4 py-2.5 bg-[#faf7f0] border border-[#dfd7c5] rounded-xl text-sm text-stone-900 placeholder:text-stone-600 focus:outline-none focus:ring-2 focus:ring-[#0d5c3f]/30 focus:border-[#0d5c3f]"
              />
            </div>

            {mode === 'signup' && !isAdminMode && (
              <p className="text-xs text-stone-700 bg-[#faf7f0] border border-[#c9a227]/60 rounded-xl p-3 leading-relaxed">
                Internal reselling portal — Seller registration only. New seller accounts start as <strong className="text-stone-900">Pending</strong> until approved by Admin.
              </p>
            )}

            <button
              type="submit"
              disabled={busy || !supabaseReady}
              className="w-full py-3 bg-[#0d5c3f] hover:bg-[#09442e] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md transition-colors cursor-pointer"
            >
              {busy
                ? 'Please wait...'
                : mode === 'signup' && !isAdminMode
                ? 'Create Seller Account'
                : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
