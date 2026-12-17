'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Settings2 } from 'lucide-react';

export function ConfigMissingScreen({
  hasUrl,
  hasAnonKey,
}: {
  hasUrl: boolean;
  hasAnonKey: boolean;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
            <Settings2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Konfigurasi belum lengkap</h1>
            <p className="text-sm text-slate-500">
              BKU Komite · SMK Ma&apos;arif 1 Sendang Agung
            </p>
          </div>
        </div>

        <p className="mt-5 text-sm leading-relaxed text-slate-700">
          Aplikasi membutuhkan dua variabel lingkungan Supabase agar dapat terhubung ke database,
          autentikasi, dan ruang penyimpanan bukti transaksi. Demi keamanan, kunci akses tidak
          disimpan di dalam kode sumber aplikasi.
        </p>

        <div className="mt-5 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <code className="font-[family-name:var(--font-mono)] text-xs font-medium text-slate-900">
              VITE_SUPABASE_URL
            </code>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                hasUrl ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {hasUrl ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Sudah terisi
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4" />
                  Belum diisi
                </>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <code className="font-[family-name:var(--font-mono)] text-xs font-medium text-slate-900">
              VITE_SUPABASE_ANON_KEY
            </code>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                hasAnonKey ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {hasAnonKey ? (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  Sudah terisi
                </>
              ) : (
                <>
                  <AlertCircle className="h-4 w-4" />
                  Belum diisi
                </>
              )}
            </span>
          </div>
        </div>

        <div className="mt-5 space-y-2 text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-800">Cara melengkapi konfigurasi:</p>
          <ol className="list-decimal space-y-1.5 pl-4">
            <li>
              Buat berkas <code className="font-[family-name:var(--font-mono)] text-slate-900">.env.local</code> di
              direktori utama proyek (atau tambahkan pada pengaturan Environment Variables di server).
            </li>
            <li>
              Isi variabel <code className="font-[family-name:var(--font-mono)] text-slate-900">VITE_SUPABASE_URL</code>{' '}
              dengan URL proyek Supabase dan{' '}
              <code className="font-[family-name:var(--font-mono)] text-slate-900">VITE_SUPABASE_ANON_KEY</code> dengan
              kunci publik (anon key) proyek Supabase Anda.
            </li>
            <li>Muat ulang atau jalankan kembali aplikasi setelah variabel disimpan.</li>
          </ol>
        </div>
      </div>
    </main>
  );
}
