'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import {
  Anggaran,
  Kategori,
  MenuKey,
  Pemasukan,
  Pengaturan,
  Pengeluaran,
  SaldoAwal,
  UserRole,
} from '@/lib/types';
import {
  hitungGrafikBulanan,
  hitungRekapKategori,
  hitungRingkasanSaldo,
} from '@/lib/ledger';
import { formatRupiah, formatTanggalIndonesia, labelSumberDana } from '@/lib/format';

function formatRingkasRupiah(n: number): string {
  const val = Math.abs(Math.round(n));
  if (val === 0) return 'Rp 0';
  if (val >= 1_000_000_000) {
    return `${(n / 1_000_000_000).toFixed(1).replace('.0', '')} M`;
  }
  if (val >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1).replace('.0', '')} jt`;
  }
  if (val >= 1_000) {
    return `${Math.round(n / 1_000)} rb`;
  }
  return `${val}`;
}

export function DashboardView({
  tahunAjaran,
  pengaturan,
  role,
  saldoAwalList,
  kategoriList,
  anggaranList,
  pemasukanList,
  pengeluaranList,
  onNavigate,
}: {
  tahunAjaran: string;
  pengaturan: Pengaturan;
  role: UserRole;
  saldoAwalList: SaldoAwal[];
  kategoriList: Kategori[];
  anggaranList: Anggaran[];
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  onNavigate: (menu: MenuKey) => void;
}) {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const ringkasan = useMemo(
    () => hitungRingkasanSaldo(saldoAwalList, pemasukanList, pengeluaranList),
    [saldoAwalList, pemasukanList, pengeluaranList]
  );

  const rekapKategori = useMemo(
    () => hitungRekapKategori(kategoriList, anggaranList, pengeluaranList),
    [kategoriList, anggaranList, pengeluaranList]
  );

  const totalPaguAnggaran = useMemo(
    () => rekapKategori.reduce((acc, item) => acc + item.anggaran, 0),
    [rekapKategori]
  );

  const totalRealisasiKategori = useMemo(
    () => rekapKategori.reduce((acc, item) => acc + item.realisasiTotal, 0),
    [rekapKategori]
  );

  const persentaseTotalSerapan =
    totalPaguAnggaran > 0
      ? (totalRealisasiKategori / totalPaguAnggaran) * 100
      : totalRealisasiKategori > 0
        ? 100
        : 0;

  const grafikBulanan = useMemo(
    () => hitungGrafikBulanan(tahunAjaran, pemasukanList, pengeluaranList),
    [tahunAjaran, pemasukanList, pengeluaranList]
  );

  const maxBarValue = useMemo(() => {
    let max = 0;
    for (const pt of grafikBulanan) {
      if (pt.pemasukan > max) max = pt.pemasukan;
      if (pt.pengeluaran > max) max = pt.pengeluaran;
    }
    return max > 0 ? max : 1_000_000;
  }, [grafikBulanan]);

  // 5 Transaksi Terakhir (gabungan pemasukan & pengeluaran)
  const transaksiTerakhir = useMemo(() => {
    const items: {
      id: string;
      jenis: 'pemasukan' | 'pengeluaran';
      tanggal: string;
      nomor_bukti: string;
      uraian: string;
      sumber: 'komite' | 'seragam';
      jumlah: number;
      created_at: string;
    }[] = [];

    for (const p of pemasukanList) {
      items.push({
        id: `in-${p.id}`,
        jenis: 'pemasukan',
        tanggal: p.tanggal,
        nomor_bukti: p.nomor_bukti,
        uraian: p.keterangan || 'Pemasukan dana',
        sumber: p.sumber,
        jumlah: Math.round(Number(p.jumlah) || 0),
        created_at: p.created_at || '',
      });
    }
    for (const k of pengeluaranList) {
      items.push({
        id: `out-${k.id}`,
        jenis: 'pengeluaran',
        tanggal: k.tanggal,
        nomor_bukti: k.nomor_bukti,
        uraian: k.uraian,
        sumber: k.sumber,
        jumlah: Math.round(Number(k.jumlah) || 0),
        created_at: k.created_at || '',
      });
    }

    items.sort((a, b) => {
      if (a.tanggal !== b.tanggal) return b.tanggal.localeCompare(a.tanggal);
      return b.created_at.localeCompare(a.created_at);
    });

    return items.slice(0, 5);
  }, [pemasukanList, pengeluaranList]);

  // Peringatan otomatis
  const daftarPeringatan = useMemo(() => {
    const warnings: string[] = [];

    if (
      ringkasan.pemasukanKomite > 0 &&
      ringkasan.saldoKomite < 0.2 * ringkasan.pemasukanKomite
    ) {
      warnings.push(
        `Sisa saldo Komite (${formatRupiah(
          ringkasan.saldoKomite
        )}) berada di bawah 20% dari total pemasukan Komite (${formatRupiah(
          ringkasan.pemasukanKomite
        )}).`
      );
    }

    if (
      ringkasan.pemasukanSeragam > 0 &&
      ringkasan.saldoSeragam < 0.2 * ringkasan.pemasukanSeragam
    ) {
      warnings.push(
        `Sisa saldo Seragam (${formatRupiah(
          ringkasan.saldoSeragam
        )}) berada di bawah 20% dari total pemasukan Seragam (${formatRupiah(
          ringkasan.pemasukanSeragam
        )}).`
      );
    }

    const kategoriMelebihi = rekapKategori.filter((r) => r.status === 'melebihi');
    for (const item of kategoriMelebihi) {
      warnings.push(
        `Realisasi kategori ${item.kategori.kode} (${item.kategori.nama}) sebesar ${formatRupiah(
          item.realisasiTotal
        )} telah melebihi pagu anggaran (${formatRupiah(item.anggaran)}).`
      );
    }

    return warnings;
  }, [ringkasan, rekapKategori]);

  const activeMonthPoint =
    grafikBulanan.find((m) => m.ym === hoveredMonth) || null;

  // Geometri SVG Grafik Arus Kas Bulanan Biru Keemasan
  const chartLeft = 64;
  const chartRight = 744;
  const chartTop = 18;
  const chartBottom = 182;
  const chartHeight = chartBottom - chartTop;
  const colSpan = (chartRight - chartLeft) / Math.max(1, grafikBulanan.length);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  const totalSerapanSvgWidth = Math.round(
    (Math.min(100, Math.max(0, persentaseTotalSerapan)) / 100) * 300
  );

  return (
    <div className="space-y-6">
      {/* Header Kontekstual */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
            Ringkasan Kas Komite
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            {pengaturan.nama_sekolah} · Tahun Ajaran {tahunAjaran}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('bku')}
            className="rounded-lg border border-blue-950/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#0f295c] hover:border-amber-400/60 hover:bg-blue-50/60"
          >
            Buka Buku Kas Umum
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lpj')}
            className="rounded-lg bg-gradient-to-r from-[#0c214a] via-[#15387a] to-[#0f295c] px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-amber-50 shadow-2xs ring-1 ring-amber-400/45 transition-colors hover:from-[#12306b] hover:to-[#1d4899]"
          >
            Cetak / Ekspor LPJ
          </button>
        </div>
      </div>

      {/* Peringatan Saldo / Anggaran */}
      {daftarPeringatan.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-400/60 bg-gradient-to-r from-amber-50 via-[#fffdf5] to-amber-50/70 p-4 text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Perhatian Pengelolaan Anggaran &amp; Kas</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-amber-900">
                {daftarPeringatan.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* 3 Jendela Saldo Utama Biru Keemasan */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Ringkasan Saldo">
        {/* Saldo Komite */}
        <div className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-br from-white via-[#f7faff] to-[#eef4ff] shadow-2xs">
          <div className="border-b border-blue-900/10 bg-gradient-to-r from-[#0e2657]/[0.07] via-[#1d4ed8]/[0.05] to-amber-400/[0.12] px-5 py-2.5">
            <p className="text-xs font-semibold text-[#0f295c]">Saldo Sumber Dana Komite</p>
          </div>
          <div className="p-5 pt-4">
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#0b1d3d] tabular-nums">
              {formatRupiah(ringkasan.saldoKomite)}
            </p>
            <div className="mt-4 space-y-1.5 border-t border-blue-900/10 pt-3 text-xs">
              <div className="flex items-center justify-between text-slate-500">
                <span>Saldo Awal</span>
                <span className="font-[family-name:var(--font-mono)] tabular-nums">
                  {formatRupiah(ringkasan.saldoAwalKomite)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Total Pemasukan</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-[#1d4ed8] tabular-nums">
                  + {formatRupiah(ringkasan.pemasukanKomite)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Total Pengeluaran</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-amber-700 tabular-nums">
                  - {formatRupiah(ringkasan.pengeluaranKomite)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Saldo Seragam */}
        <div className="overflow-hidden rounded-xl border border-amber-400/40 bg-gradient-to-br from-white via-[#fafcff] to-[#fdf7e8] shadow-2xs">
          <div className="border-b border-amber-500/15 bg-gradient-to-r from-[#0e2657]/[0.07] via-amber-400/[0.1] to-amber-300/[0.14] px-5 py-2.5">
            <p className="text-xs font-semibold text-[#0f295c]">Saldo Sumber Dana Seragam</p>
          </div>
          <div className="p-5 pt-4">
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold text-[#0b1d3d] tabular-nums">
              {formatRupiah(ringkasan.saldoSeragam)}
            </p>
            <div className="mt-4 space-y-1.5 border-t border-amber-500/15 pt-3 text-xs">
              <div className="flex items-center justify-between text-slate-500">
                <span>Saldo Awal</span>
                <span className="font-[family-name:var(--font-mono)] tabular-nums">
                  {formatRupiah(ringkasan.saldoAwalSeragam)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Total Pemasukan</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-[#1d4ed8] tabular-nums">
                  + {formatRupiah(ringkasan.pemasukanSeragam)}
                </span>
              </div>
              <div className="flex items-center justify-between text-slate-700">
                <span>Total Pengeluaran</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-amber-700 tabular-nums">
                  - {formatRupiah(ringkasan.pengeluaranSeragam)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Total Kas - Jendela Utama Biru Tua Keemasan */}
        <div className="overflow-hidden rounded-xl border border-amber-400/50 bg-gradient-to-br from-[#0a1e46] via-[#123270] to-[#081530] text-white shadow-sm">
          <div className="border-b border-amber-300/20 bg-gradient-to-r from-amber-400/18 via-amber-300/10 to-transparent px-5 py-2.5">
            <p className="text-xs font-semibold text-amber-300">
              Total Kas Gabungan (Komite + Seragam)
            </p>
          </div>
          <div className="p-5 pt-4">
            <p className="font-[family-name:var(--font-mono)] text-2xl font-bold tracking-wide text-amber-50 tabular-nums">
              {formatRupiah(ringkasan.totalKas)}
            </p>
            <div className="mt-4 space-y-1.5 border-t border-amber-300/20 pt-3 text-xs">
              <div className="flex items-center justify-between text-blue-200/85">
                <span>Total Saldo Awal</span>
                <span className="font-[family-name:var(--font-mono)] text-amber-100 tabular-nums">
                  {formatRupiah(ringkasan.saldoAwalKomite + ringkasan.saldoAwalSeragam)}
                </span>
              </div>
              <div className="flex items-center justify-between text-blue-100">
                <span>Total Pemasukan</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-sky-300 tabular-nums">
                  + {formatRupiah(ringkasan.totalPemasukan)}
                </span>
              </div>
              <div className="flex items-center justify-between text-blue-100">
                <span>Total Pengeluaran</span>
                <span className="font-[family-name:var(--font-mono)] font-semibold text-amber-300 tabular-nums">
                  - {formatRupiah(ringkasan.totalPengeluaran)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Jendela Grafik Pemasukan & Pengeluaran Bulanan (Biru Safir & Emas) */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="flex flex-col justify-between gap-2 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-amber-50">
              Grafik Pemasukan dan Pengeluaran per Bulan
            </h2>
            <p className="text-xs text-blue-200/85">
              Perbandingan arus kas bulanan selama Tahun Ajaran {tahunAjaran}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-amber-100">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-gradient-to-b from-sky-300 to-blue-600 ring-1 ring-white/30" />
              Pemasukan (Biru Safir)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-gradient-to-b from-amber-300 to-amber-600 ring-1 ring-white/30" />
              Pengeluaran (Emas)
            </span>
          </div>
        </div>

        <div className="p-5">
          {/* Info bulan yang dipilih / disorot */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-900/10 bg-gradient-to-r from-[#eef4ff]/80 via-white to-[#fef9eb]/80 px-3.5 py-2 text-xs text-slate-700">
            {activeMonthPoint ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <strong className="text-[#0b1d3d]">Bulan {activeMonthPoint.label}</strong>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  Pemasukan:{' '}
                  <span className="font-[family-name:var(--font-mono)] font-semibold text-[#1d4ed8] tabular-nums">
                    {formatRupiah(activeMonthPoint.pemasukan)}
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  Pengeluaran:{' '}
                  <span className="font-[family-name:var(--font-mono)] font-semibold text-amber-700 tabular-nums">
                    {formatRupiah(activeMonthPoint.pengeluaran)}
                  </span>
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>
                  Selisih:{' '}
                  <span
                    className={`font-[family-name:var(--font-mono)] font-semibold tabular-nums ${
                      activeMonthPoint.pemasukan - activeMonthPoint.pengeluaran >= 0
                        ? 'text-[#0f295c]'
                        : 'text-red-600'
                    }`}
                  >
                    {formatRupiah(activeMonthPoint.pemasukan - activeMonthPoint.pengeluaran)}
                  </span>
                </span>
              </div>
            ) : (
              <span className="text-slate-500">
                Arahkan kursor atau klik kolom bulan pada grafik untuk meninjau rincian nominal arus kas.
              </span>
            )}
          </div>

          {/* SVG Vector Chart Biru Keemasan */}
          <div className="mt-4 overflow-x-auto pb-1">
            <div className="min-w-[640px]">
              <svg
                viewBox="0 0 760 214"
                role="img"
                aria-label={`Grafik batang pemasukan dan pengeluaran Tahun Ajaran ${tahunAjaran}`}
                className="h-56 w-full select-none"
              >
                <defs>
                  <linearGradient id="gradBiruPemasukan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" />
                    <stop offset="50%" stopColor="#1d4ed8" />
                    <stop offset="100%" stopColor="#0f295c" />
                  </linearGradient>
                  <linearGradient id="gradEmasPengeluaran" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fcd34d" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                  <linearGradient id="gradSorotBulan" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1e40af" stopOpacity="0.09" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.14" />
                  </linearGradient>
                </defs>

                {/* Garis bantu skala Y */}
                {yTicks.map((ratio) => {
                  const yPos = Math.round(chartBottom - ratio * chartHeight);
                  const tickVal = maxBarValue * ratio;
                  return (
                    <g key={ratio}>
                      <line
                        x1={chartLeft}
                        y1={yPos}
                        x2={chartRight}
                        y2={yPos}
                        stroke={ratio === 0 ? '#94a3b8' : '#dbe5f5'}
                        strokeWidth={ratio === 0 ? '1.2' : '1'}
                        strokeDasharray={ratio === 0 ? undefined : '4 4'}
                      />
                      <text
                        x={chartLeft - 8}
                        y={yPos + 4}
                        textAnchor="end"
                        className="fill-slate-500 font-[family-name:var(--font-mono)] text-[10px]"
                      >
                        {formatRingkasRupiah(tickVal)}
                      </text>
                    </g>
                  );
                })}

                {/* Batang per Bulan */}
                {grafikBulanan.map((pt, idx) => {
                  const slotX = chartLeft + idx * colSpan;
                  const centerX = slotX + colSpan / 2;
                  const barWidth = Math.min(16, Math.max(10, Math.floor(colSpan * 0.27)));
                  const gap = 3;

                  const rawInH =
                    pt.pemasukan > 0
                      ? Math.max(5, Math.round((pt.pemasukan / maxBarValue) * chartHeight))
                      : 0;
                  const rawOutH =
                    pt.pengeluaran > 0
                      ? Math.max(5, Math.round((pt.pengeluaran / maxBarValue) * chartHeight))
                      : 0;

                  const inX = centerX - barWidth - gap / 2;
                  const outX = centerX + gap / 2;
                  const inY = chartBottom - rawInH;
                  const outY = chartBottom - rawOutH;
                  const isSelected = hoveredMonth === pt.ym;

                  return (
                    <g
                      key={pt.ym}
                      tabIndex={0}
                      role="button"
                      aria-label={`${pt.label}: Pemasukan ${formatRupiah(pt.pemasukan)}, Pengeluaran ${formatRupiah(pt.pengeluaran)}`}
                      onMouseEnter={() => setHoveredMonth(pt.ym)}
                      onFocus={() => setHoveredMonth(pt.ym)}
                      onClick={() => setHoveredMonth(pt.ym)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setHoveredMonth(pt.ym);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <rect
                        x={slotX + 2}
                        y={chartTop - 6}
                        width={Math.max(12, colSpan - 4)}
                        height={chartHeight + 28}
                        rx={8}
                        fill={isSelected ? 'url(#gradSorotBulan)' : 'transparent'}
                        stroke={isSelected ? '#f59e0b' : 'transparent'}
                        strokeOpacity={isSelected ? '0.45' : '0'}
                      />

                      {rawInH > 0 && (
                        <rect
                          x={inX}
                          y={inY}
                          width={barWidth}
                          height={rawInH}
                          rx={3}
                          fill="url(#gradBiruPemasukan)"
                        />
                      )}

                      {rawOutH > 0 && (
                        <rect
                          x={outX}
                          y={outY}
                          width={barWidth}
                          height={rawOutH}
                          rx={3}
                          fill="url(#gradEmasPengeluaran)"
                        />
                      )}

                      <text
                        x={centerX}
                        y={chartBottom + 18}
                        textAnchor="middle"
                        className={`font-[family-name:var(--font-mono)] text-[11px] ${
                          isSelected ? 'fill-[#0b1d3d] font-bold' : 'fill-slate-600'
                        }`}
                      >
                        {pt.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Jendela Tabel & Grafik Anggaran vs Realisasi per Kategori */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="flex flex-col justify-between gap-2 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-amber-50">
              Anggaran vs Realisasi per Kategori
            </h2>
            <p className="text-xs text-blue-200/85">
              Pemantauan serapan RKAS/RAPBK Komite berdasarkan kategori belanja
            </p>
          </div>
          {role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('kategori_anggaran')}
              className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap text-amber-300 hover:text-amber-200 hover:underline"
            >
              Atur Pagu Anggaran
              <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
            </button>
          )}
        </div>

        {/* Ringkasan Grafik Total Serapan RKAS Biru Keemasan */}
        {rekapKategori.length > 0 && (
          <div className="flex flex-col justify-between gap-3 border-b border-blue-900/10 bg-gradient-to-r from-[#eef4ff]/70 via-white to-[#fef9eb]/75 px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="text-xs text-slate-700">
              <span className="font-semibold text-[#0b1d3d]">Total Serapan RKAS:</span>{' '}
              <span className="font-[family-name:var(--font-mono)] font-semibold text-[#163a82] tabular-nums">
                {formatRupiah(totalRealisasiKategori)}
              </span>{' '}
              dari pagu{' '}
              <span className="font-[family-name:var(--font-mono)] font-semibold text-amber-800 tabular-nums">
                {formatRupiah(totalPaguAnggaran)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <svg
                viewBox="0 0 300 10"
                aria-label="Grafik total serapan anggaran"
                className="h-2.5 w-44 shrink-0 overflow-hidden rounded-full sm:w-56"
              >
                <defs>
                  <linearGradient id="totalSerapanGrad" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#1d4ed8" />
                    <stop offset="60%" stopColor="#2563eb" />
                    <stop offset="100%" stopColor="#f59e0b" />
                  </linearGradient>
                </defs>
                <rect x="0" y="0" width="300" height="10" rx="5" fill="#dbe5f5" />
                {totalSerapanSvgWidth > 0 && (
                  <rect
                    x="0"
                    y="0"
                    width={totalSerapanSvgWidth}
                    height="10"
                    rx="5"
                    fill="url(#totalSerapanGrad)"
                  />
                )}
              </svg>
              <span className="font-[family-name:var(--font-mono)] text-xs font-bold text-[#0b1d3d] tabular-nums">
                {totalPaguAnggaran > 0 ? `${persentaseTotalSerapan.toFixed(1)}%` : '0.0%'}
              </span>
            </div>
          </div>
        )}

        {rekapKategori.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada kategori atau anggaran yang terdaftar pada tahun ajaran ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-blue-900/10 bg-[#eaf1fb] text-xs font-semibold text-[#0f295c]">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Anggaran</th>
                  <th className="px-4 py-3 text-right">Realisasi</th>
                  <th className="w-48 px-4 py-3">Visualisasi Serapan</th>
                  <th className="px-4 py-3 text-right">% Terpakai</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-900/10">
                {rekapKategori.map((item) => {
                  const pctClamped = Math.min(100, Math.max(0, item.persentase));
                  const barSvgWidth = Math.round((pctClamped / 100) * 160);
                  const gradId =
                    item.status === 'melebihi'
                      ? 'url(#katMerahGrad)'
                      : item.status === 'hampir_habis'
                        ? 'url(#katEmasGrad)'
                        : 'url(#katBiruGrad)';

                  return (
                    <tr key={String(item.kategori.id)} className="hover:bg-blue-50/50">
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold text-[#163a82] tabular-nums">
                        {item.kategori.kode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.kategori.nama}
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs text-slate-700 tabular-nums">
                        {formatRupiah(item.anggaran)}
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-medium text-[#0b1d3d] tabular-nums">
                        {formatRupiah(item.realisasiTotal)}
                      </td>
                      <td className="px-4 py-3">
                        <svg
                          viewBox="0 0 160 8"
                          aria-hidden="true"
                          className="h-2 w-full overflow-hidden rounded-full"
                        >
                          <defs>
                            <linearGradient id="katBiruGrad" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#1e40af" />
                              <stop offset="100%" stopColor="#3b82f6" />
                            </linearGradient>
                            <linearGradient id="katEmasGrad" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#d97706" />
                              <stop offset="100%" stopColor="#fbbf24" />
                            </linearGradient>
                            <linearGradient id="katMerahGrad" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#dc2626" />
                              <stop offset="100%" stopColor="#ef4444" />
                            </linearGradient>
                          </defs>
                          <rect x="0" y="0" width="160" height="8" rx="4" fill="#e2e8f0" />
                          {barSvgWidth > 0 && (
                            <rect
                              x="0"
                              y="0"
                              width={barSvgWidth}
                              height="8"
                              rx="4"
                              fill={gradId}
                            />
                          )}
                        </svg>
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold text-[#0b1d3d] tabular-nums">
                        {item.anggaran > 0
                          ? `${item.persentase.toFixed(1)}%`
                          : item.realisasiTotal > 0
                            ? '>100%'
                            : '0.0%'}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {item.status === 'melebihi' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-red-600">
                            <XCircle className="h-3.5 w-3.5 shrink-0" />
                            Melebihi anggaran
                          </span>
                        ) : item.status === 'hampir_habis' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Hampir habis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#1d4ed8]">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                            Aman
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Jendela 5 Transaksi Terakhir */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="flex items-center justify-between gap-2 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white">
          <div>
            <h2 className="text-base font-semibold text-amber-50">5 Transaksi Terakhir</h2>
            <p className="text-xs text-blue-200/85">
              Aktivitas pemasukan dan pengeluaran terbaru pada Tahun Ajaran {tahunAjaran}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('bku')}
            className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap text-amber-300 hover:text-amber-200 hover:underline"
          >
            Lihat Semua di BKU
            <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
          </button>
        </div>

        {transaksiTerakhir.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-500">
              Belum ada transaksi pemasukan atau pengeluaran yang tercatat pada tahun ajaran ini.
            </p>
            {role === 'admin' && (
              <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate('pemasukan')}
                  className="rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-xs font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8]"
                >
                  Catat Pemasukan Pertama
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('pengaturan')}
                  className="rounded-lg border border-blue-950/20 bg-white px-4 py-2 text-xs font-medium text-[#0f295c] hover:bg-blue-50/60"
                >
                  Isi Data Contoh di Pengaturan
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-blue-900/10 bg-[#eaf1fb] text-xs font-semibold text-[#0f295c]">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">No. Bukti</th>
                  <th className="px-4 py-3">Uraian</th>
                  <th className="px-4 py-3">Jenis &amp; Sumber</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-900/10">
                {transaksiTerakhir.map((tx) => (
                  <tr key={tx.id} className="hover:bg-blue-50/50">
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                      {formatTanggalIndonesia(tx.tanggal)}
                    </td>
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-medium whitespace-nowrap text-[#0f295c]">
                      {tx.nomor_bukti}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{tx.uraian}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                      <span>{tx.jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-medium text-[#0b1d3d]">
                        {labelSumberDana(tx.sumber)}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold whitespace-nowrap tabular-nums ${
                        tx.jenis === 'pemasukan' ? 'text-[#1d4ed8]' : 'text-amber-700'
                      }`}
                    >
                      {tx.jenis === 'pemasukan' ? '+ ' : '- '}
                      {formatRupiah(tx.jumlah)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
