'use client';

import React, { useMemo, useState } from 'react';
import { Printer } from 'lucide-react';
import {
  Kategori,
  Pemasukan,
  Pengaturan,
  Pengeluaran,
  PeriodeMode,
  SaldoAwal,
} from '@/lib/types';
import { buildBku, daftarBulanTahunAjaran } from '@/lib/ledger';
import {
  formatBulanTahun,
  formatRupiah,
  formatTanggalIndonesia,
  labelSumberDana,
} from '@/lib/format';

export function BkuView({
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  pengaturan,
  saldoAwalList,
  pemasukanList,
  pengeluaranList,
  kategoriList,
}: {
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  pengaturan: Pengaturan;
  saldoAwalList: SaldoAwal[];
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  kategoriList: Kategori[];
}) {
  const daftarBulan = useMemo(
    () => daftarBulanTahunAjaran(tahunAjaran, pemasukanList, pengeluaranList),
    [tahunAjaran, pemasukanList, pengeluaranList]
  );

  const [mode, setMode] = useState<PeriodeMode>('penuh');
  const [bulanTahun, setBulanTahun] = useState<string>(() => daftarBulan[0] || '');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>('ganjil');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');

  const effectiveBulanTahun = daftarBulan.includes(bulanTahun)
    ? bulanTahun
    : daftarBulan[0] || '';

  const bku = useMemo(
    () =>
      buildBku(
        tahunAjaran,
        saldoAwalList,
        pemasukanList,
        pengeluaranList,
        kategoriList,
        {
          mode,
          bulanTahun: effectiveBulanTahun,
          semester,
          tanggalMulai,
          tanggalSelesai,
        }
      ),
    [
      tahunAjaran,
      saldoAwalList,
      pemasukanList,
      pengeluaranList,
      kategoriList,
      mode,
      effectiveBulanTahun,
      semester,
      tanggalMulai,
      tanggalSelesai,
    ]
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Buku Kas Umum (BKU)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Catatan kronologis penerimaan, pengeluaran, dan saldo berjalan per sumber dana
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium whitespace-nowrap text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" />
          Cetak BKU
        </button>
      </div>

      {/* Filter Periode & Tahun Ajaran */}
      <div className="no-print rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="bku-ta" className="block text-xs font-medium text-slate-600">
              Tahun Ajaran
            </label>
            <select
              id="bku-ta"
              value={tahunAjaran}
              onChange={(e) => onChangeTahunAjaran(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#4c2488] focus:outline-none"
            >
              {tahunAjaranOptions.map((ta) => (
                <option key={ta} value={ta}>
                  {ta}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="bku-mode" className="block text-xs font-medium text-slate-600">
              Jenis Periode
            </label>
            <select
              id="bku-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as PeriodeMode)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#4c2488] focus:outline-none"
            >
              <option value="penuh">Tahun Ajaran Penuh</option>
              <option value="bulanan">Per Bulan</option>
              <option value="semester">Per Semester</option>
              <option value="rentang">Rentang Tanggal</option>
            </select>
          </div>

          {mode === 'bulanan' && (
            <div className="sm:col-span-2">
              <label htmlFor="bku-bulan" className="block text-xs font-medium text-slate-600">
                Pilih Bulan
              </label>
              <select
                id="bku-bulan"
                value={effectiveBulanTahun}
                onChange={(e) => setBulanTahun(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#4c2488] focus:outline-none"
              >
                {daftarBulan.map((ym) => (
                  <option key={ym} value={ym}>
                    {formatBulanTahun(ym)}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'semester' && (
            <div className="sm:col-span-2">
              <label htmlFor="bku-semester" className="block text-xs font-medium text-slate-600">
                Pilih Semester
              </label>
              <select
                id="bku-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value as 'ganjil' | 'genap')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#4c2488] focus:outline-none"
              >
                <option value="ganjil">Semester Ganjil (Juli – Desember)</option>
                <option value="genap">Semester Genap (Januari – Juni)</option>
              </select>
            </div>
          )}

          {mode === 'rentang' && (
            <>
              <div>
                <label htmlFor="bku-start" className="block text-xs font-medium text-slate-600">
                  Dari Tanggal
                </label>
                <input
                  id="bku-start"
                  type="date"
                  value={tanggalMulai}
                  onChange={(e) => setTanggalMulai(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#4c2488] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="bku-end" className="block text-xs font-medium text-slate-600">
                  Sampai Tanggal
                </label>
                <input
                  id="bku-end"
                  type="date"
                  value={tanggalSelesai}
                  onChange={(e) => setTanggalSelesai(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#4c2488] focus:outline-none"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Judul Cetak BKU */}
      <div className="hidden print:block print:pb-4 print:text-center">
        <p className="text-sm font-semibold uppercase">{pengaturan.nama_organisasi}</p>
        <h2 className="text-lg font-bold uppercase">{pengaturan.nama_sekolah}</h2>
        <p className="mt-1 text-base font-bold">BUKU KAS UMUM KOMITE</p>
        <p className="text-xs">
          Periode: {bku.labelPeriode} · Tahun Ajaran {tahunAjaran}
        </p>
      </div>

      {/* Tabel BKU (Dapat digulir horizontal pada layar kecil) */}
      <div className="lpj-print-sheet rounded-xl border border-slate-200 bg-white">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Periode aktif: <strong className="text-slate-900">{bku.labelPeriode}</strong>
          </span>
          <span>{bku.rows.length} baris transaksi</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead className="border-b border-slate-300 bg-slate-50 font-semibold text-slate-700">
              <tr>
                <th className="w-10 border-r border-slate-200 px-3 py-3 text-center">No</th>
                <th className="w-32 border-r border-slate-200 px-3 py-3">Tanggal</th>
                <th className="w-36 border-r border-slate-200 px-3 py-3">No. Bukti</th>
                <th className="min-w-[220px] border-r border-slate-200 px-3 py-3">Uraian</th>
                <th className="w-24 border-r border-slate-200 px-3 py-3">Sumber Dana</th>
                <th className="w-32 border-r border-slate-200 px-3 py-3 text-right">Penerimaan</th>
                <th className="w-32 border-r border-slate-200 px-3 py-3 text-right">Pengeluaran</th>
                <th className="w-32 border-r border-slate-200 px-3 py-3 text-right">
                  Saldo Komite
                </th>
                <th className="w-32 border-r border-slate-200 px-3 py-3 text-right">
                  Saldo Seragam
                </th>
                <th className="w-36 px-3 py-3 text-right">Saldo Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {/* Baris Saldo Awal */}
              <tr className="bg-slate-50/70 font-medium text-slate-800">
                <td className="border-r border-slate-200 px-3 py-2.5 text-center">-</td>
                <td className="border-r border-slate-200 px-3 py-2.5">-</td>
                <td className="border-r border-slate-200 px-3 py-2.5">-</td>
                <td className="border-r border-slate-200 px-3 py-2.5 font-semibold">
                  Saldo Awal ({bku.labelPeriode})
                </td>
                <td className="border-r border-slate-200 px-3 py-2.5">-</td>
                <td className="border-r border-slate-200 px-3 py-2.5 text-right">-</td>
                <td className="border-r border-slate-200 px-3 py-2.5 text-right">-</td>
                <td className="border-r border-slate-200 px-3 py-2.5 text-right font-[family-name:var(--font-mono)] tabular-nums">
                  {formatRupiah(bku.saldoAwalKomite)}
                </td>
                <td className="border-r border-slate-200 px-3 py-2.5 text-right font-[family-name:var(--font-mono)] tabular-nums">
                  {formatRupiah(bku.saldoAwalSeragam)}
                </td>
                <td className="px-3 py-2.5 text-right font-[family-name:var(--font-mono)] font-bold text-slate-900 tabular-nums">
                  {formatRupiah(bku.saldoAwalTotal)}
                </td>
              </tr>

              {bku.rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-sm text-slate-500">
                    Tidak ada transaksi pada periode ini.
                  </td>
                </tr>
              ) : (
                bku.rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="border-r border-slate-100 px-3 py-2.5 text-center font-[family-name:var(--font-mono)] text-slate-500 tabular-nums">
                      {row.no}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 whitespace-nowrap text-slate-700">
                      {formatTanggalIndonesia(row.tanggal)}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 font-[family-name:var(--font-mono)] font-medium whitespace-nowrap text-slate-900">
                      {row.nomor_bukti}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 text-slate-900">
                      {row.uraian}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 whitespace-nowrap text-slate-700">
                      {labelSumberDana(row.sumber)}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-emerald-700 tabular-nums">
                      {row.penerimaan > 0 ? formatRupiah(row.penerimaan) : '-'}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-red-600 tabular-nums">
                      {row.pengeluaran > 0 ? formatRupiah(row.pengeluaran) : '-'}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-slate-800 tabular-nums">
                      {formatRupiah(row.saldoKomite)}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-2.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-slate-800 tabular-nums">
                      {formatRupiah(row.saldoSeragam)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-[family-name:var(--font-mono)] font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                      {formatRupiah(row.saldoTotal)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="border-t-2 border-slate-300 bg-slate-100 font-semibold text-slate-900">
              <tr>
                <td colSpan={5} className="border-r border-slate-200 px-3 py-3 text-right">
                  Total Periode ({bku.labelPeriode})
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-emerald-800 tabular-nums">
                  {formatRupiah(bku.totalPenerimaan)}
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-red-700 tabular-nums">
                  {formatRupiah(bku.totalPengeluaran)}
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                  {formatRupiah(bku.saldoAkhirKomite)}
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                  {formatRupiah(bku.saldoAkhirSeragam)}
                </td>
                <td className="px-3 py-3 text-right font-[family-name:var(--font-mono)] font-bold whitespace-nowrap text-[#241142] tabular-nums">
                  {formatRupiah(bku.saldoAkhirTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
