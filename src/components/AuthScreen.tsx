import React, { useState } from 'react';
import { Layers, ShieldCheck, Store, AlertCircle, CheckCircle2 } from 'lucide-react';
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
  const [mode, setMode] = useState<'signin' | 'signup'>(isAdminMode ? 'signin' : 'signin');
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
    <div className="min-h-screen bg-[#f8f7f4] text-stone-900 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200 shadow-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#022448] text-white flex items-center justify-center shadow-md overflow-hidden">
            {siteSettings.logoUrl ? (
              <img src={siteSettings.logoUrl} alt={siteSettings.siteName} className="w-full h-full object-cover" />
            ) : (
              <Layers className="w-7 h-7" />
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#022448]">{siteSettings.siteName}</h1>
            <p className="text-xs text-stone-500 mt-1">{siteSettings.tagline}</p>
          </div>
          {isAdminMode && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> Admin Sign In ({ADMIN_EMAIL})
            </span>
          )}
        </div>

        {!supabaseReady && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
            <div className="flex items-center gap-2 font-bold">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>Supabase connection is not configured in this environment</span>
            </div>
            <p className="leading-relaxed text-amber-800">
              Add <code className="font-mono font-semibold">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
              <code className="font-mono font-semibold">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in environment settings to connect to your live Supabase database.
            </p>
          </div>
        )}

        {!isAdminMode && (
          <div className="grid grid-cols-2 p-1 bg-stone-100 rounded-2xl text-xs font-bold">
            <button
              type="button"
              onClick={() => setMode('signin')}
              className={`py-2.5 rounded-xl transition-all ${
                mode === 'signin' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('signup')}
              className={`py-2.5 rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                mode === 'signup' ? 'bg-white text-[#022448] shadow-sm' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <Store className="w-3.5 h-3.5" /> Seller Sign Up
            </button>
          </div>
        )}

        {authError && (
          <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {authNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{authNotice}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && !isAdminMode && (
            <>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Rafsan Chowdhury"
                  className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#022448]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#022448]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Shop Name</label>
                  <input
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Optional now"
                    className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#022448]"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={isAdminMode ? ADMIN_EMAIL : 'seller@example.com'}
              className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#022448]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password (min 6 characters)"
              className="w-full px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#022448]"
            />
          </div>

          {mode === 'signup' && !isAdminMode && (
            <p className="text-[11px] text-stone-500 bg-stone-50 border border-stone-200 rounded-xl p-3">
              Internal reselling portal — Seller registration only. New seller accounts start as <strong>Pending</strong> until approved by Admin.
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !supabaseReady}
            className="w-full py-3 bg-[#022448] hover:bg-[#021c38] disabled:opacity-50 text-white font-semibold text-sm rounded-xl shadow-md transition-all"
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
  );
}
