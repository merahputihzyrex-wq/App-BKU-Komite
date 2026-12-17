'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Session } from '@supabase/supabase-js';
import {
  Anggaran,
  Kategori,
  MenuKey,
  Pemasukan,
  Pengaturan,
  Pengeluaran,
  SaldoAwal,
  SupabaseConfig,
  ToastMessage,
  UserRole,
} from '@/lib/types';
import { getSupabaseClient } from '@/lib/supabase';
import {
  DEFAULT_PENGATURAN,
  fetchDataTahunAjaran,
  fetchPengaturan,
  fetchTahunAjaranTersedia,
  fetchUserRole,
  getLogoSignedUrl,
} from '@/lib/services';
import { translateSupabaseError } from '@/lib/errors';
import { ConfigMissingScreen } from './config-missing-screen';
import { LoginScreen, NoAccessScreen } from './login-screen';
import { AppNavigationShell } from './app-navigation';
import { DashboardView } from './dashboard-view';
import { PemasukanView } from './pemasukan-view';
import { PengeluaranView } from './pengeluaran-view';
import { BkuView } from './bku-view';
import { LpjView } from './lpj-view';
import { KategoriAnggaranView } from './kategori-anggaran-view';
import { PengaturanView } from './pengaturan-view';
import { LogAktivitasView } from './log-aktivitas-view';
import { TableSkeleton, ToastViewport } from './ui-primitives';

export function BkuKomiteApp({
  serverUrl,
  serverAnonKey,
}: {
  serverUrl: string;
  serverAnonKey: string;
}) {
  const supabaseUrl = (serverUrl || process.env.VITE_SUPABASE_URL || '').trim();
  const supabaseAnonKey = (serverAnonKey || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const isConfigured = Boolean(supabaseUrl && supabaseAnonKey);

  if (!isConfigured) {
    return (
      <ConfigMissingScreen
        hasUrl={Boolean(supabaseUrl)}
        hasAnonKey={Boolean(supabaseAnonKey)}
      />
    );
  }

  return <AuthenticatedWorkspace config={{ url: supabaseUrl, anonKey: supabaseAnonKey }} />;
}

function AuthenticatedWorkspace({ config }: { config: SupabaseConfig }) {
  const supabase = useMemo(() => getSupabaseClient(config), [config]);

  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [checkedUserId, setCheckedUserId] = useState<string>('');
  const [role, setRole] = useState<UserRole | null>(null);

  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [pengaturan, setPengaturan] = useState<Pengaturan>(DEFAULT_PENGATURAN);
  const [logoSignedUrl, setLogoSignedUrl] = useState<string | null>(null);

  const [tahunAjaran, setTahunAjaran] = useState<string>('');
  const [tahunAjaranOptions, setTahunAjaranOptions] = useState<string[]>(['2026/2027']);

  const [kategoriList, setKategoriList] = useState<Kategori[]>([]);
  const [saldoAwalList, setSaldoAwalList] = useState<SaldoAwal[]>([]);
  const [anggaranList, setAnggaranList] = useState<Anggaran[]>([]);
  const [pemasukanList, setPemasukanList] = useState<Pemasukan[]>([]);
  const [pengeluaranList, setPengeluaranList] = useState<Pengeluaran[]>([]);
  const [usedKategoriIds, setUsedKategoriIds] = useState<Set<string>>(new Set());

  const [dataLoading, setDataLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (type: 'success' | 'error' | 'info', title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Pantau status sesi login Supabase
  useEffect(() => {
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setAuthReady(true);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setAuthReady(true);
      if (!nextSession) {
        setRole(null);
        setCheckedUserId('');
        setActiveMenu('dashboard');
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase]);

  const currentUserId = session?.user?.id || '';

  const runBootstrap = useCallback(
    async (userId: string, preferredTa?: string) => {
      try {
        const userRole = await fetchUserRole(supabase, userId);
        setRole(userRole);
        if (!userRole) {
          setCheckedUserId(userId);
          return;
        }

        const cfg = await fetchPengaturan(supabase);
        setPengaturan(cfg);

        const signedLogo = await getLogoSignedUrl(supabase, cfg.logo_url);
        setLogoSignedUrl(signedLogo);

        const options = await fetchTahunAjaranTersedia(supabase, cfg.tahun_ajaran_aktif);
        const targetTa = preferredTa || cfg.tahun_ajaran_aktif;
        if (!options.includes(targetTa)) {
          options.unshift(targetTa);
        }
        setTahunAjaranOptions(options);
        setTahunAjaran(targetTa);
        setCheckedUserId(userId);
      } catch (err) {
        setCheckedUserId(userId);
        notify('error', 'Gagal memuat profil akses', translateSupabaseError(err));
      }
    },
    [supabase, notify]
  );

  // Muat peran dan pengaturan awal secara asinkron saat user login
  useEffect(() => {
    if (!currentUserId) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      await runBootstrap(currentUserId);
    });
    return () => {
      active = false;
    };
  }, [currentUserId, runBootstrap]);

  const reloadDataForTahun = useCallback(
    async (ta: string) => {
      if (!ta || !role) return;
      setDataLoading(true);
      try {
        const res = await fetchDataTahunAjaran(supabase, ta);
        setKategoriList(res.kategoriList);
        setSaldoAwalList(res.saldoAwalList);
        setAnggaranList(res.anggaranList);
        setPemasukanList(res.pemasukanList);
        setPengeluaranList(res.pengeluaranList);
        setUsedKategoriIds(res.usedKategoriIds);
      } catch (err) {
        notify('error', 'Gagal memuat data keuangan', translateSupabaseError(err));
      } finally {
        setDataLoading(false);
      }
    },
    [supabase, role, notify]
  );

  // Muat transaksi & anggaran saat tahun ajaran aktif atau peran berubah
  useEffect(() => {
    if (!tahunAjaran || !role) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (!active) return;
      setDataLoading(true);
      try {
        const res = await fetchDataTahunAjaran(supabase, tahunAjaran);
        if (!active) return;
        setKategoriList(res.kategoriList);
        setSaldoAwalList(res.saldoAwalList);
        setAnggaranList(res.anggaranList);
        setPemasukanList(res.pemasukanList);
        setPengeluaranList(res.pengeluaranList);
        setUsedKategoriIds(res.usedKategoriIds);
      } catch (err) {
        if (!active) return;
        notify('error', 'Gagal memuat data keuangan', translateSupabaseError(err));
      } finally {
        if (active) setDataLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [tahunAjaran, role, supabase, notify]);

  const handleChangeTahunAjaran = useCallback((nextTa: string) => {
    setTahunAjaranOptions((prev) => (prev.includes(nextTa) ? prev : [nextTa, ...prev]));
    setTahunAjaran(nextTa);
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setRole(null);
    setCheckedUserId('');
  };

  // Proteksi menu khusus Admin
  const handleSelectMenu = (menu: MenuKey) => {
    if (
      role !== 'admin' &&
      (menu === 'kategori_anggaran' || menu === 'pengaturan' || menu === 'log_aktivitas')
    ) {
      setActiveMenu('dashboard');
      return;
    }
    setActiveMenu(menu);
  };

  const roleLoading = Boolean(currentUserId && checkedUserId !== currentUserId);

  if (!authReady || roleLoading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#07152e] via-[#0e2654] to-[#061024] p-4">
        <Loader2 className="h-7 w-7 animate-spin text-amber-300" />
        <p className="text-sm font-medium text-amber-100/90">Memuat aplikasi BKU Komite...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <>
        <LoginScreen supabase={supabase} onLoginSuccess={() => {}} />
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!role) {
    return (
      <>
        <NoAccessScreen
          email={session.user.email}
          userId={session.user.id}
          onRetryAccess={() => {
            setCheckedUserId('');
            runBootstrap(session.user.id);
          }}
          onSignOut={handleSignOut}
        />
        <ToastViewport toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const effectiveTahunAjaran = tahunAjaran || pengaturan.tahun_ajaran_aktif;
  const logoKeyPart = pengaturan.logo_url ? pengaturan.logo_url.slice(0, 48) : '';
  const pengaturanResetKey = `${effectiveTahunAjaran}::${pengaturan.nama_sekolah}::${pengaturan.tahun_ajaran_aktif}::${logoKeyPart}::${
    saldoAwalList.map((s) => `${s.sumber}:${s.jumlah}`).join('|')
  }`;

  return (
    <>
      <AppNavigationShell
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
        role={role}
        userEmail={session.user.email || 'Pengguna'}
        pengaturan={pengaturan}
        logoSignedUrl={logoSignedUrl}
        tahunAjaran={effectiveTahunAjaran}
        tahunAjaranOptions={tahunAjaranOptions}
        onChangeTahunAjaran={handleChangeTahunAjaran}
        onRefresh={() => reloadDataForTahun(effectiveTahunAjaran)}
        refreshing={dataLoading}
        onSignOut={handleSignOut}
      >
        {dataLoading && kategoriList.length === 0 ? (
          <div className="rounded-xl border border-amber-400/35 bg-gradient-to-b from-white to-[#f8fbff] shadow-xs">
            <TableSkeleton rows={7} />
          </div>
        ) : (
          <>
            {activeMenu === 'dashboard' && (
              <DashboardView
                tahunAjaran={effectiveTahunAjaran}
                pengaturan={pengaturan}
                role={role}
                saldoAwalList={saldoAwalList}
                kategoriList={kategoriList}
                anggaranList={anggaranList}
                pemasukanList={pemasukanList}
                pengeluaranList={pengeluaranList}
                onNavigate={handleSelectMenu}
              />
            )}

            {activeMenu === 'pemasukan' && (
              <PemasukanView
                supabase={supabase}
                role={role}
                tahunAjaran={effectiveTahunAjaran}
                tahunAjaranOptions={tahunAjaranOptions}
                onChangeTahunAjaran={handleChangeTahunAjaran}
                pemasukanList={pemasukanList}
                pengeluaranList={pengeluaranList}
                saldoAwalList={saldoAwalList}
                onDataChanged={() => reloadDataForTahun(effectiveTahunAjaran)}
                onNotify={notify}
              />
            )}

            {activeMenu === 'pengeluaran' && (
              <PengeluaranView
                supabase={supabase}
                role={role}
                tahunAjaran={effectiveTahunAjaran}
                tahunAjaranOptions={tahunAjaranOptions}
                onChangeTahunAjaran={handleChangeTahunAjaran}
                kategoriList={kategoriList}
                pemasukanList={pemasukanList}
                pengeluaranList={pengeluaranList}
                saldoAwalList={saldoAwalList}
                onDataChanged={() => reloadDataForTahun(effectiveTahunAjaran)}
                onNotify={notify}
              />
            )}

            {activeMenu === 'bku' && (
              <BkuView
                tahunAjaran={effectiveTahunAjaran}
                tahunAjaranOptions={tahunAjaranOptions}
                onChangeTahunAjaran={handleChangeTahunAjaran}
                pengaturan={pengaturan}
                logoSignedUrl={logoSignedUrl}
                saldoAwalList={saldoAwalList}
                pemasukanList={pemasukanList}
                pengeluaranList={pengeluaranList}
                kategoriList={kategoriList}
                onNotify={notify}
              />
            )}

            {activeMenu === 'lpj' && (
              <LpjView
                tahunAjaran={effectiveTahunAjaran}
                tahunAjaranOptions={tahunAjaranOptions}
                onChangeTahunAjaran={handleChangeTahunAjaran}
                pengaturan={pengaturan}
                logoSignedUrl={logoSignedUrl}
                saldoAwalList={saldoAwalList}
                kategoriList={kategoriList}
                anggaranList={anggaranList}
                pemasukanList={pemasukanList}
                pengeluaranList={pengeluaranList}
                onNotify={notify}
              />
            )}

            {activeMenu === 'kategori_anggaran' && role === 'admin' && (
              <KategoriAnggaranView
                key={effectiveTahunAjaran}
                supabase={supabase}
                role={role}
                tahunAjaran={effectiveTahunAjaran}
                tahunAjaranOptions={tahunAjaranOptions}
                onChangeTahunAjaran={handleChangeTahunAjaran}
                kategoriList={kategoriList}
                anggaranList={anggaranList}
                pengeluaranList={pengeluaranList}
                usedKategoriIds={usedKategoriIds}
                onDataChanged={() => reloadDataForTahun(effectiveTahunAjaran)}
                onNotify={notify}
              />
            )}

            {activeMenu === 'pengaturan' && role === 'admin' && (
              <PengaturanView
                key={pengaturanResetKey}
                supabase={supabase}
                role={role}
                pengaturan={pengaturan}
                logoSignedUrl={logoSignedUrl}
                tahunAjaran={effectiveTahunAjaran}
                tahunAjaranOptions={tahunAjaranOptions}
                onChangeTahunAjaran={handleChangeTahunAjaran}
                saldoAwalList={saldoAwalList}
                kategoriList={kategoriList}
                pemasukanList={pemasukanList}
                pengeluaranList={pengeluaranList}
                onAllReload={async (preferredTa) => {
                  await runBootstrap(session.user.id, preferredTa);
                  await reloadDataForTahun(preferredTa || effectiveTahunAjaran);
                }}
                onNotify={notify}
              />
            )}

            {activeMenu === 'log_aktivitas' && role === 'admin' && (
              <LogAktivitasView supabase={supabase} role={role} onNotify={notify} />
            )}
          </>
        )}
      </AppNavigationShell>

      <ToastViewport toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
