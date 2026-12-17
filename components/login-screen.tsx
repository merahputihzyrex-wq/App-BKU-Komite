'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { BookOpenCheck, Eye, EyeOff, Loader2, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { translateSupabaseError } from '@/lib/errors';

export function LoginScreen({
  supabase,
  onLoginSuccess,
}: {
  supabase: SupabaseClient;
  onLoginSuccess: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: { email?: string; password?: string } = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = 'Alamat email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Format alamat email tidak valid.';
    }

    if (!password) {
      nextErrors.password = 'Kata sandi wajib diisi.';
    } else if (password.length < 6) {
      nextErrors.password = 'Kata sandi minimal terdiri dari 6 karakter.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) {
        setErrors({ form: translateSupabaseError(error) });
      } else {
        onLoginSuccess();
      }
    } catch (err) {
      setErrors({ form: translateSupabaseError(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#150a26] via-[#241142] to-[#120821] p-4">
      {/* Cahaya latar kaca ungu-emas yang halus */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 -left-24 h-96 w-96 rounded-full bg-purple-600/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-32 h-96 w-96 rounded-full bg-amber-400/15 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md rounded-2xl border border-amber-300/30 bg-white/95 p-6 shadow-[0_24px_64px_-16px_rgba(8,3,18,0.75)] backdrop-blur-xl sm:p-8"
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#351961] to-[#1e0d38] text-amber-300 shadow-sm ring-1 ring-amber-400/40">
            <BookOpenCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#1a0d30]">BKU Komite</h1>
            <p className="text-xs font-medium text-amber-700">
              SMK Ma&apos;arif 1 Sendang Agung
            </p>
          </div>
        </div>

        <div className="mt-6 border-t border-purple-950/10 pt-5">
          <h2 className="text-base font-semibold text-slate-900">Masuk ke Sistem Keuangan</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Gunakan akun resmi Pengurus Komite atau Pemeriksa untuk mengakses Buku Kas Umum dan
            Laporan Pertanggungjawaban.
          </p>
        </div>

        {errors.form && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-red-700"
          >
            {errors.form}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-slate-700">
              Alamat Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@sekolah.sch.id"
              className={`mt-1.5 w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                errors.email
                  ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                  : 'border-slate-300 focus:border-[#4c2488] focus:ring-[#4c2488]/20'
              }`}
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
              Kata Sandi
            </label>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className={`w-full rounded-lg border bg-white py-2.5 pr-10 pl-3.5 text-sm text-slate-900 focus:ring-2 focus:outline-none ${
                  errors.password
                    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-slate-300 focus:border-[#4c2488] focus:ring-[#4c2488]/20'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-[#3b1d6b]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#28124a] via-[#381a66] to-[#28124a] px-4 py-2.5 text-sm font-semibold text-amber-100 shadow-sm ring-1 ring-amber-400/35 transition-all hover:from-[#34185f] hover:via-[#46217d] hover:to-[#34185f] hover:text-amber-50 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin text-amber-300" />}
            {loading ? 'Memverifikasi Akun...' : 'Masuk'}
          </button>
        </form>

        <p className="mt-6 border-t border-purple-950/10 pt-4 text-center text-xs text-slate-500">
          Pendaftaran akun dikelola langsung oleh Administrator / Bendahara Komite.
        </p>
      </motion.div>
    </main>
  );
}

export function NoAccessScreen({
  email,
  userId,
  onRetryAccess,
  onSignOut,
}: {
  email?: string | null;
  userId?: string | null;
  onRetryAccess?: () => void;
  onSignOut: () => void;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#150a26] via-[#241142] to-[#120821] p-4">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -bottom-24 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 w-full max-w-md rounded-2xl border border-amber-300/30 bg-white/95 p-6 text-center shadow-2xl backdrop-blur-xl sm:p-8"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-800 ring-1 ring-amber-400/40">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-[#1a0d30]">
          Akun belum memiliki akses. Hubungi Bendahara Komite.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Akun{email ? ` (${email})` : ''} berhasil diautentikasi, tetapi belum terdaftar pada tabel
          peran pengguna (<code className="font-[family-name:var(--font-mono)] text-xs">user_roles</code>).
        </p>
        {userId && (
          <p className="mt-2 font-[family-name:var(--font-mono)] text-xs text-slate-500">
            UID: {userId}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {onRetryAccess && (
            <button
              type="button"
              onClick={onRetryAccess}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#28124a] to-[#3b1c6b] px-4 py-2 text-sm font-semibold text-amber-100 ring-1 ring-amber-400/35 hover:from-[#34185f] hover:to-[#482382]"
            >
              <RefreshCw className="h-4 w-4 text-amber-300" />
              Cek Ulang Hak Akses
            </button>
          )}
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-4 w-4" />
            Keluar dari Akun
          </button>
        </div>
      </motion.div>
    </main>
  );
}
