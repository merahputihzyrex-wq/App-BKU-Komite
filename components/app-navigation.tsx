'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BookOpen,
  BookOpenCheck,
  Calendar,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Tags,
  X,
} from 'lucide-react';
import { MenuKey, Pengaturan, UserRole } from '@/lib/types';

interface NavItem {
  key: MenuKey;
  label: string;
  adminOnly?: boolean;
  icon: React.ComponentType<{ className?: string }>;
}

export const MENU_ITEMS: NavItem[] = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'pemasukan', label: 'Pemasukan', icon: ArrowDownCircle },
  { key: 'pengeluaran', label: 'Pengeluaran', icon: ArrowUpCircle },
  { key: 'bku', label: 'Buku Kas Umum', icon: BookOpen },
  { key: 'lpj', label: 'Laporan LPJ', icon: FileSpreadsheet },
  { key: 'kategori_anggaran', label: 'Kategori & Anggaran', adminOnly: true, icon: Tags },
  { key: 'pengaturan', label: 'Pengaturan', adminOnly: true, icon: Settings },
  { key: 'log_aktivitas', label: 'Log Aktivitas', adminOnly: true, icon: History },
];

export function AppNavigationShell({
  activeMenu,
  onSelectMenu,
  role,
  userEmail,
  pengaturan,
  logoSignedUrl,
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  onRefresh,
  refreshing,
  onSignOut,
  children,
}: {
  activeMenu: MenuKey;
  onSelectMenu: (key: MenuKey) => void;
  role: UserRole;
  userEmail: string;
  pengaturan: Pengaturan;
  logoSignedUrl: string | null;
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const visibleMenus = MENU_ITEMS.filter((item) => !item.adminOnly || role === 'admin');
  const currentMenuObj = visibleMenus.find((m) => m.key === activeMenu) || visibleMenus[0];

  const handleNavClick = (key: MenuKey) => {
    onSelectMenu(key);
    setMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-gradient-to-br from-[#eef4fc] via-[#f4f7fc] to-[#faf6eb]">
      {/* Sidebar Desktop Glassy Biru Tua Keemasan */}
      <aside className="no-print relative hidden w-64 shrink-0 flex-col overflow-hidden border-r border-amber-300/25 bg-gradient-to-b from-[#0b1f47]/95 via-[#091838]/94 to-[#061026]/97 text-blue-50 shadow-[8px_0_32px_-12px_rgba(6,16,38,0.45)] backdrop-blur-2xl lg:flex">
        {/* Pendar cahaya kaca dekoratif Biru Safir & Emas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-16 h-56 w-56 rounded-full bg-amber-400/18 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-[-40px] bottom-16 h-64 w-64 rounded-full bg-blue-500/22 blur-3xl"
        />

        {/* Identitas Aplikasi */}
        <div className="relative z-10 flex items-center gap-3 border-b border-amber-300/15 px-5 py-4">
          {logoSignedUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoSignedUrl}
              alt={pengaturan.nama_sekolah}
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-lg bg-white/95 object-contain p-0.5 ring-1 ring-amber-300/50"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400/28 to-amber-500/10 text-amber-300 shadow-inner ring-1 ring-amber-300/45 backdrop-blur-md">
              <BookOpenCheck className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-wide text-amber-50">BKU Komite</p>
            <p className="truncate text-xs text-amber-200/80">{pengaturan.nama_sekolah}</p>
          </div>
        </div>

        {/* Pemilih Tahun Ajaran Glassy */}
        <div className="relative z-10 border-b border-amber-300/15 px-4 py-3.5">
          <label
            htmlFor="sidebar-tahun-ajaran"
            className="flex items-center gap-1.5 text-xs font-medium text-amber-200/85"
          >
            <Calendar className="h-3.5 w-3.5 text-amber-300" />
            Tahun Ajaran
          </label>
          <select
            id="sidebar-tahun-ajaran"
            value={tahunAjaran}
            onChange={(e) => onChangeTahunAjaran(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-amber-300/30 bg-white/[0.08] px-3 py-2 font-[family-name:var(--font-mono)] text-xs font-semibold text-amber-50 backdrop-blur-md transition-colors hover:bg-white/[0.13] focus:border-amber-300/70 focus:outline-none"
          >
            {tahunAjaranOptions.map((ta) => (
              <option key={ta} value={ta} className="bg-[#0a1c40] text-amber-50">
                {ta} {ta === pengaturan.tahun_ajaran_aktif ? '(Aktif)' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Menu Navigasi Glassy Beranimasi */}
        <nav className="relative z-10 flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="Menu Utama">
          {visibleMenus.map((item) => {
            const Icon = item.icon;
            const isActive = activeMenu === item.key;
            return (
              <motion.button
                key={item.key}
                type="button"
                onClick={() => handleNavClick(item.key)}
                whileHover={{ x: 3 }}
                whileTap={{ scale: 0.985 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium whitespace-nowrap transition-colors ${
                  isActive
                    ? 'text-amber-100'
                    : 'text-blue-100/80 hover:bg-white/[0.07] hover:text-white'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="desktopGlassNavIndicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-amber-300/45 bg-gradient-to-r from-amber-400/25 via-blue-400/15 to-white/[0.06] shadow-[0_4px_20px_-4px_rgba(245,185,66,0.28),inset_0_1px_0_0_rgba(255,255,255,0.22)] backdrop-blur-md"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 shrink-0 transition-colors ${
                    isActive
                      ? 'text-amber-300'
                      : 'text-blue-300/75 group-hover:text-amber-200'
                  }`}
                />
                <span className="relative z-10 truncate">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>

        {/* Panel Pengguna Bawah Glassy */}
        <div className="relative z-10 border-t border-amber-300/15 bg-white/[0.04] p-4 backdrop-blur-md">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-amber-50">{userEmail}</p>
            <p className="mt-0.5 text-xs text-blue-200/75">
              Peran:{' '}
              <span className="text-amber-300/95">
                {role === 'admin' ? 'Admin Bendahara' : 'Pemeriksa (Viewer)'}
              </span>
            </p>
          </div>
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            onClick={onSignOut}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-white/[0.08] px-3 py-2 text-xs font-medium text-amber-100 backdrop-blur-md transition-colors hover:border-amber-300/55 hover:bg-amber-400/15"
          >
            <LogOut className="h-3.5 w-3.5 text-amber-300" />
            Keluar
          </motion.button>
        </div>
      </aside>

      {/* Area Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Glassy Biru Keemasan */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-amber-500/25 bg-gradient-to-r from-[#0e2554]/92 via-[#13316e]/90 to-[#0d224d]/93 px-4 text-white shadow-[0_4px_24px_-12px_rgba(9,24,56,0.35)] backdrop-blur-xl lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg border border-amber-300/30 bg-white/10 p-2 text-amber-100 shadow-2xs backdrop-blur-md hover:bg-white/15 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </motion.button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm">
                <span className="hidden font-medium text-blue-200/85 sm:inline">BKU Komite</span>
                <span className="hidden text-amber-400/80 sm:inline" aria-hidden="true">
                  /
                </span>
                <span className="truncate font-semibold text-amber-50">
                  {currentMenuObj?.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Pemilih Tahun Ajaran ringkas di mobile */}
            <select
              aria-label="Pilih Tahun Ajaran"
              value={tahunAjaran}
              onChange={(e) => onChangeTahunAjaran(e.target.value)}
              className="rounded-lg border border-amber-300/30 bg-white/10 px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs font-semibold text-amber-50 backdrop-blur-md focus:border-amber-300 focus:outline-none lg:hidden"
            >
              {tahunAjaranOptions.map((ta) => (
                <option key={ta} value={ta} className="bg-[#0a1c40] text-amber-50">
                  TA {ta}
                </option>
              ))}
            </select>

            <span className="hidden text-xs text-blue-100/80 md:inline">
              TA{' '}
              <strong className="font-[family-name:var(--font-mono)] text-amber-200">
                {tahunAjaran}
              </strong>
              {' · '}
              <span className="font-medium text-amber-300">
                {role === 'admin' ? 'Admin' : 'Viewer'}
              </span>
            </span>

            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={onRefresh}
              disabled={refreshing}
              title="Muat ulang data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/35 bg-white/10 px-3 py-1.5 text-xs font-medium whitespace-nowrap text-amber-50 backdrop-blur-md transition-colors hover:border-amber-300/60 hover:bg-amber-400/15 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 text-amber-300 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </motion.button>
          </div>
        </header>

        {/* Drawer Navigasi Mobile Glassy Biru Keemasan */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="no-print fixed inset-0 z-50 flex lg:hidden">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="fixed inset-0 bg-[#050e21]/65 backdrop-blur-xs"
                onClick={() => setMobileMenuOpen(false)}
              />
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: 0 }}
                exit={{ x: '-100%' }}
                transition={{ type: 'spring', stiffness: 380, damping: 34 }}
                className="relative z-10 flex w-72 max-w-[85vw] flex-col overflow-hidden border-r border-amber-300/30 bg-gradient-to-b from-[#0b1f47]/94 via-[#091838]/94 to-[#061026]/97 text-blue-50 shadow-2xl backdrop-blur-2xl"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -left-12 h-48 w-48 rounded-full bg-amber-400/18 blur-3xl"
                />

                <div className="relative z-10 flex items-center justify-between border-b border-amber-300/15 px-4 py-3.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-amber-50">BKU Komite</p>
                    <p className="truncate text-xs text-amber-200/80">{pengaturan.nama_sekolah}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-label="Tutup menu"
                    className="rounded-lg p-1.5 text-blue-200 hover:bg-white/10 hover:text-amber-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <nav className="relative z-10 flex-1 space-y-1.5 overflow-y-auto p-3">
                  {visibleMenus.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeMenu === item.key;
                    return (
                      <motion.button
                        key={item.key}
                        type="button"
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleNavClick(item.key)}
                        className={`relative flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium whitespace-nowrap transition-colors ${
                          isActive
                            ? 'text-amber-100'
                            : 'text-blue-100/80 hover:bg-white/[0.08] hover:text-white'
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="mobileGlassNavIndicator"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                            className="absolute inset-0 rounded-xl border border-amber-300/45 bg-gradient-to-r from-amber-400/25 via-blue-400/15 to-white/[0.06] backdrop-blur-md"
                          />
                        )}
                        <Icon
                          className={`relative z-10 h-4 w-4 shrink-0 ${
                            isActive ? 'text-amber-300' : 'text-blue-300/75'
                          }`}
                        />
                        <span className="relative z-10">{item.label}</span>
                      </motion.button>
                    );
                  })}
                </nav>

                <div className="relative z-10 border-t border-amber-300/15 bg-white/[0.04] p-4 backdrop-blur-md">
                  <p className="truncate text-xs font-medium text-amber-50">{userEmail}</p>
                  <p className="mt-0.5 text-xs text-blue-200/75">
                    Peran:{' '}
                    <span className="text-amber-300">
                      {role === 'admin' ? 'Admin Bendahara' : 'Pemeriksa (Viewer)'}
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-white/[0.08] px-3 py-2 text-xs font-medium text-amber-100 hover:bg-amber-400/15"
                  >
                    <LogOut className="h-3.5 w-3.5 text-amber-300" />
                    Keluar
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Konten Halaman dengan Transisi Halus (Padding minimal 16px di semua sisi) */}
        <main className="min-w-0 flex-1 p-4 lg:p-6">
          <motion.div
            key={activeMenu}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="mx-auto w-full max-w-7xl min-w-0 print:!transform-none print:!opacity-100"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}
