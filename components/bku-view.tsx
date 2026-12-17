'use client';

import React, { useMemo, useState } from 'react';
import { FileDown, Loader2, Printer } from 'lucide-react';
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
  getTodayIso,
  labelSumberDana,
} from '@/lib/format';
import { exportBkuToPdf } from '@/lib/export-pdf';

export function BkuView({
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  pengaturan,
  logoSignedUrl,
  saldoAwalList,
  pemasukanList,
  pengeluaranList,
  kategoriList,
  onNotify,
}: {
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  pengaturan: Pengaturan;
  logoSignedUrl: string | null;
  saldoAwalList: SaldoAwal[];
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  kategoriList: Kategori[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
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
  const [kota, setKota] = useState('Sendang Agung');
  const [tanggalLaporan, setTanggalLaporan] = useState(getTodayIso());
  const [downloadingPdf, setDownloadingPdf] = useState(false);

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

  const handleExportPdf = async () => {
    setDownloadingPdf(true);
    try {
      await exportBkuToPdf({
        pengaturan,
        logoSignedUrl,
        tahunAjaran,
        bku,
        kota: kota.trim() || 'Sendang Agung',
        tanggalLaporan,
      });
      onNotify(
        'success',
        'Dokumen PDF BKU berhasil diunduh',
        `BKU periode ${bku.labelPeriode} dengan kop resmi ${pengaturan.nama_sekolah}`
      );
    } catch {
      onNotify(
        'error',
        'Gagal mengunduh PDF BKU',
        'Terjadi kesalahan saat menyusun berkas PDF Buku Kas Umum.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
            Buku Kas Umum (BKU)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Catatan kronologis penerimaan, pengeluaran, dan saldo berjalan per sumber dana
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-950/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#0f295c] hover:bg-blue-50/60"
          >
            <Printer className="h-3.5 w-3.5 text-[#1d4ed8]" />
            Cetak BKU
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-xs font-semibold whitespace-nowrap text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
          >
            {downloadingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
            ) : (
              <FileDown className="h-3.5 w-3.5 text-amber-300" />
            )}
            {downloadingPdf ? 'Menyusun PDF...' : 'Unduh PDF Resmi'}
          </button>
        </div>
      </div>

      {/* Filter Periode & Tahun Ajaran */}
      <div className="no-print rounded-xl border border-amber-400/35 bg-gradient-to-r from-white via-[#f8fbff] to-[#fdfaf0] p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="bku-ta" className="block text-xs font-medium text-slate-600">
              Tahun Ajaran
            </label>
            <select
              id="bku-ta"
              value={tahunAjaran}
              onChange={(e) => onChangeTahunAjaran(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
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
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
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
                className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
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
                className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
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
                  className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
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
                  className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
                />
              </div>
            </>
          )}
          <div>
            <label htmlFor="bku-kota" className="block text-xs font-medium text-slate-600">
              Kota Pengesahan PDF
            </label>
            <input
              id="bku-kota"
              type="text"
              value={kota}
              onChange={(e) => setKota(e.target.value)}
              placeholder="Sendang Agung"
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="bku-tgl-cetak" className="block text-xs font-medium text-slate-600">
              Tanggal Pengesahan PDF
            </label>
            <input
              id="bku-tgl-cetak"
              type="date"
              value={tanggalLaporan}
              onChange={(e) => setTanggalLaporan(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Kop Resmi Cetak BKU */}
      <div className="hidden print:block print:pb-4">
        <div className="border-b-4 border-double border-slate-900 pb-3">
          <div className="flex items-center justify-center gap-4">
            {logoSignedUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSignedUrl}
                alt={`Logo ${pengaturan.nama_sekolah}`}
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 object-contain"
              />
            )}
            <div className="text-center">
              <p className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                LEMBAGA PENDIDIKAN MA&rsquo;ARIF NAHDLATUL ULAMA
              </p>
              <h2 className="text-lg font-extrabold tracking-tight text-slate-950 uppercase">
                {pengaturan.nama_sekolah}
              </h2>
              <p className="text-xs font-bold tracking-wide text-slate-800 uppercase">
                {pengaturan.nama_organisasi}
              </p>
              <p className="text-[11px] text-slate-600">
                Kecamatan Sendang Agung, Kabupaten Lampung Tengah, Provinsi Lampung
              </p>
            </div>
          </div>
        </div>
        <div className="mt-3 text-center">
          <p className="text-base font-bold text-slate-950 uppercase">BUKU KAS UMUM (BKU) KOMITE</p>
          <p className="text-xs text-slate-700">
            Periode: {bku.labelPeriode} · Tahun Ajaran {tahunAjaran}
          </p>
        </div>
      </div>

      {/* Tabel BKU (Dapat digulir horizontal pada layar kecil) */}
      <div className="lpj-print-sheet overflow-hidden rounded-xl border border-amber-400/35 bg-white shadow-2xs">
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-4 py-3 text-xs text-blue-100">
          <span>
            Periode aktif: <strong className="text-amber-200">{bku.labelPeriode}</strong>
          </span>
          <span className="text-amber-300">{bku.rows.length} baris transaksi</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
            <thead className="border-b border-blue-900/15 bg-[#eaf1fb] font-semibold text-[#0f295c]">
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
            <tfoot className="border-t-2 border-blue-900/20 bg-gradient-to-r from-[#eaf1fb] to-[#fdf6e2] font-semibold text-[#0b1d3d]">
              <tr>
                <td colSpan={5} className="border-r border-slate-200 px-3 py-3 text-right">
                  Total Periode ({bku.labelPeriode})
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-[#1d4ed8] tabular-nums">
                  {formatRupiah(bku.totalPenerimaan)}
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap text-amber-800 tabular-nums">
                  {formatRupiah(bku.totalPengeluaran)}
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                  {formatRupiah(bku.saldoAkhirKomite)}
                </td>
                <td className="border-r border-slate-200 px-3 py-3 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                  {formatRupiah(bku.saldoAkhirSeragam)}
                </td>
                <td className="px-3 py-3 text-right font-[family-name:var(--font-mono)] font-bold whitespace-nowrap text-[#0b1d3d] tabular-nums">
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
