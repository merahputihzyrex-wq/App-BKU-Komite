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
    return max > 0 ? max : 1;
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

  return (
    <div className="space-y-6">
      {/* Header Kontekstual */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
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
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50"
          >
            Buka Buku Kas Umum
          </button>
          <button
            type="button"
            onClick={() => onNavigate('lpj')}
            className="rounded-lg bg-gradient-to-r from-[#28124a] to-[#3b1c6b] px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-amber-50 shadow-2xs ring-1 ring-amber-400/35 transition-colors hover:from-[#34185f] hover:to-[#492382]"
          >
            Cetak / Ekspor LPJ
          </button>
        </div>
      </div>

      {/* Peringatan Saldo / Anggaran */}
      {daftarPeringatan.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50/80 p-4 text-amber-950"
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

      {/* 3 Kartu Saldo Utama */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-label="Ringkasan Saldo">
        {/* Saldo Komite */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Sumber Dana Komite</p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(ringkasan.saldoKomite)}
          </p>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span>Saldo Awal</span>
              <span className="font-[family-name:var(--font-mono)] tabular-nums">
                {formatRupiah(ringkasan.saldoAwalKomite)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700">
              <span>Total Pemasukan</span>
              <span className="font-[family-name:var(--font-mono)] font-medium text-emerald-700 tabular-nums">
                + {formatRupiah(ringkasan.pemasukanKomite)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700">
              <span>Total Pengeluaran</span>
              <span className="font-[family-name:var(--font-mono)] font-medium text-red-600 tabular-nums">
                - {formatRupiah(ringkasan.pengeluaranKomite)}
              </span>
            </div>
          </div>
        </div>

        {/* Saldo Seragam */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Saldo Sumber Dana Seragam</p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-bold text-slate-900 tabular-nums">
            {formatRupiah(ringkasan.saldoSeragam)}
          </p>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs">
            <div className="flex items-center justify-between text-slate-500">
              <span>Saldo Awal</span>
              <span className="font-[family-name:var(--font-mono)] tabular-nums">
                {formatRupiah(ringkasan.saldoAwalSeragam)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700">
              <span>Total Pemasukan</span>
              <span className="font-[family-name:var(--font-mono)] font-medium text-emerald-700 tabular-nums">
                + {formatRupiah(ringkasan.pemasukanSeragam)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-700">
              <span>Total Pengeluaran</span>
              <span className="font-[family-name:var(--font-mono)] font-medium text-red-600 tabular-nums">
                - {formatRupiah(ringkasan.pengeluaranSeragam)}
              </span>
            </div>
          </div>
        </div>

        {/* Total Kas - Kartu Utama Ungu Tua Keemasan */}
        <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-[#231040] via-[#2e1554] to-[#170a2b] p-5 text-white shadow-sm">
          <p className="text-xs font-medium text-amber-300">
            Total Kas Gabungan (Komite + Seragam)
          </p>
          <p className="mt-2 font-[family-name:var(--font-mono)] text-2xl font-bold tracking-wide text-amber-50 tabular-nums">
            {formatRupiah(ringkasan.totalKas)}
          </p>
          <div className="mt-4 space-y-1.5 border-t border-amber-300/20 pt-3 text-xs">
            <div className="flex items-center justify-between text-purple-200/80">
              <span>Total Saldo Awal</span>
              <span className="font-[family-name:var(--font-mono)] text-amber-100 tabular-nums">
                {formatRupiah(ringkasan.saldoAwalKomite + ringkasan.saldoAwalSeragam)}
              </span>
            </div>
            <div className="flex items-center justify-between text-purple-100">
              <span>Total Pemasukan</span>
              <span className="font-[family-name:var(--font-mono)] font-medium text-amber-300 tabular-nums">
                + {formatRupiah(ringkasan.totalPemasukan)}
              </span>
            </div>
            <div className="flex items-center justify-between text-purple-100">
              <span>Total Pengeluaran</span>
              <span className="font-[family-name:var(--font-mono)] font-medium text-rose-300 tabular-nums">
                - {formatRupiah(ringkasan.totalPengeluaran)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Grafik Batang Pemasukan & Pengeluaran Bulanan */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Grafik Pemasukan dan Pengeluaran per Bulan
            </h2>
            <p className="text-xs text-slate-500">
              Perbandingan arus kas bulanan selama Tahun Ajaran {tahunAjaran}
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-[#4c2488]" />
              Pemasukan
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-500" />
              Pengeluaran
            </span>
          </div>
        </div>

        {/* Info bulan yang dipilih / disorot */}
        <div className="mt-3 min-h-[20px] text-xs text-slate-600">
          {activeMonthPoint ? (
            <span>
              <strong className="text-slate-900">{activeMonthPoint.label}</strong>
              {' · '}Pemasukan:{' '}
              <span className="font-[family-name:var(--font-mono)] font-semibold text-[#4c2488] tabular-nums">
                {formatRupiah(activeMonthPoint.pemasukan)}
              </span>
              {' · '}Pengeluaran:{' '}
              <span className="font-[family-name:var(--font-mono)] font-semibold text-amber-700 tabular-nums">
                {formatRupiah(activeMonthPoint.pengeluaran)}
              </span>
            </span>
          ) : (
            <span className="text-slate-400">
              Arahkan kursor atau ketuk batang bulan untuk melihat rincian nominal.
            </span>
          )}
        </div>

        <div className="mt-3 overflow-x-auto pb-1">
          <div className="grid min-w-[600px] grid-cols-12 gap-2 pt-2">
            {grafikBulanan.map((pt) => {
              const inHeightPct =
                pt.pemasukan > 0 ? Math.max(4, Math.round((pt.pemasukan / maxBarValue) * 100)) : 0;
              const outHeightPct =
                pt.pengeluaran > 0
                  ? Math.max(4, Math.round((pt.pengeluaran / maxBarValue) * 100))
                  : 0;
              const isSelected = hoveredMonth === pt.ym;

              return (
                <button
                  key={pt.ym}
                  type="button"
                  onMouseEnter={() => setHoveredMonth(pt.ym)}
                  onFocus={() => setHoveredMonth(pt.ym)}
                  onClick={() => setHoveredMonth(pt.ym)}
                  className={`flex flex-col items-center rounded-lg p-1.5 transition-colors ${
                    isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex h-36 w-full items-end justify-center gap-1 border-b border-slate-200 px-1">
                    <div
                      style={{ height: `${inHeightPct}%` }}
                      title={`Pemasukan ${pt.label}: ${formatRupiah(pt.pemasukan)}`}
                      className="w-3 rounded-t-xs bg-[#4c2488] transition-opacity"
                    />
                    <div
                      style={{ height: `${outHeightPct}%` }}
                      title={`Pengeluaran ${pt.label}: ${formatRupiah(pt.pengeluaran)}`}
                      className="w-3 rounded-t-xs bg-amber-500 transition-opacity"
                    />
                  </div>
                  <span className="mt-2 font-[family-name:var(--font-mono)] text-[11px] text-slate-600 tabular-nums">
                    {pt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tabel & Grafik Anggaran vs Realisasi per Kategori */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Anggaran vs Realisasi per Kategori
            </h2>
            <p className="text-xs text-slate-500">
              Pemantauan serapan RKAS/RAPBK Komite berdasarkan kategori belanja
            </p>
          </div>
          {role === 'admin' && (
            <button
              type="button"
              onClick={() => onNavigate('kategori_anggaran')}
              className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap text-[#3b1c6b] hover:text-[#56289c] hover:underline"
            >
              Atur Pagu Anggaran
              <ArrowRight className="h-3.5 w-3.5 text-amber-600" />
            </button>
          )}
        </div>

        {rekapKategori.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada kategori atau anggaran yang terdaftar pada tahun ajaran ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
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
              <tbody className="divide-y divide-slate-100">
                {rekapKategori.map((item) => {
                  const barWidth = Math.min(100, Math.max(0, item.persentase));
                  const barColor =
                    item.status === 'melebihi'
                      ? 'bg-red-600'
                      : item.status === 'hampir_habis'
                        ? 'bg-amber-500'
                        : 'bg-emerald-700';

                  return (
                    <tr key={String(item.kategori.id)} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-700 tabular-nums">
                        {item.kategori.kode}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {item.kategori.nama}
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs text-slate-700 tabular-nums">
                        {formatRupiah(item.anggaran)}
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-medium text-slate-900 tabular-nums">
                        {formatRupiah(item.realisasiTotal)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            style={{ width: `${barWidth}%` }}
                            className={`h-full ${barColor}`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-800 tabular-nums">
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
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-600">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                            Hampir habis
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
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

      {/* 5 Transaksi Terakhir */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">5 Transaksi Terakhir</h2>
            <p className="text-xs text-slate-500">
              Aktivitas pemasukan dan pengeluaran terbaru pada Tahun Ajaran {tahunAjaran}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('bku')}
            className="inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap text-[#3b1c6b] hover:text-[#56289c] hover:underline"
          >
            Lihat Semua di BKU
            <ArrowRight className="h-3.5 w-3.5 text-amber-600" />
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
                  className="rounded-lg bg-gradient-to-r from-[#28124a] to-[#3b1c6b] px-4 py-2 text-xs font-semibold text-amber-50 ring-1 ring-amber-400/35 hover:from-[#34185f] hover:to-[#492382]"
                >
                  Catat Pemasukan Pertama
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('pengaturan')}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Isi Data Contoh di Pengaturan
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">No. Bukti</th>
                  <th className="px-4 py-3">Uraian</th>
                  <th className="px-4 py-3">Jenis &amp; Sumber</th>
                  <th className="px-4 py-3 text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transaksiTerakhir.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                      {formatTanggalIndonesia(tx.tanggal)}
                    </td>
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-medium whitespace-nowrap text-slate-800">
                      {tx.nomor_bukti}
                    </td>
                    <td className="px-4 py-3 text-slate-900">{tx.uraian}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                      <span>{tx.jenis === 'pemasukan' ? 'Pemasukan' : 'Pengeluaran'}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-medium text-slate-800">
                        {labelSumberDana(tx.sumber)}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold whitespace-nowrap tabular-nums ${
                        tx.jenis === 'pemasukan' ? 'text-emerald-700' : 'text-red-600'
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
