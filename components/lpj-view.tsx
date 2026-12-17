'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileDown, FileSpreadsheet, Loader2, Printer } from 'lucide-react';
import {
  Anggaran,
  Kategori,
  Pemasukan,
  Pengaturan,
  Pengeluaran,
  SaldoAwal,
} from '@/lib/types';
import {
  buildBku,
  daftarBulanTahunAjaran,
  hitungRekapKategori,
} from '@/lib/ledger';
import {
  formatBulanTahun,
  formatRupiah,
  formatTanggalIndonesia,
  getTodayIso,
  labelSumberDana,
  terbilangRupiah,
} from '@/lib/format';
import {
  exportLpjToCsv,
  exportLpjToExcel,
  groupPengeluaranByKategori,
} from '@/lib/export-lpj';
import { exportLpjToPdf } from '@/lib/export-pdf';

type LpjMode = 'penuh' | 'semester' | 'bulanan';

export function LpjView({
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  pengaturan,
  logoSignedUrl,
  saldoAwalList,
  kategoriList,
  anggaranList,
  pemasukanList,
  pengeluaranList,
  onNotify,
}: {
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  pengaturan: Pengaturan;
  logoSignedUrl: string | null;
  saldoAwalList: SaldoAwal[];
  kategoriList: Kategori[];
  anggaranList: Anggaran[];
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}) {
  const daftarBulan = useMemo(
    () => daftarBulanTahunAjaran(tahunAjaran, pemasukanList, pengeluaranList),
    [tahunAjaran, pemasukanList, pengeluaranList]
  );

  const [mode, setMode] = useState<LpjMode>('penuh');
  const [bulanTahun, setBulanTahun] = useState<string>(() => daftarBulan[0] || '');
  const [semester, setSemester] = useState<'ganjil' | 'genap'>('ganjil');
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
    ]
  );

  const rekapKategori = useMemo(
    () => hitungRekapKategori(kategoriList, anggaranList, bku.inPeriodPengeluaran),
    [kategoriList, anggaranList, bku.inPeriodPengeluaran]
  );

  const groupedPengeluaran = useMemo(
    () => groupPengeluaranByKategori(bku.inPeriodPengeluaran, kategoriList),
    [bku.inPeriodPengeluaran, kategoriList]
  );

  const totalAnggaranRekap = useMemo(
    () => rekapKategori.reduce((acc, r) => acc + r.anggaran, 0),
    [rekapKategori]
  );

  const handleExportExcel = () => {
    try {
      exportLpjToExcel({
        pengaturan,
        tahunAjaran,
        bku,
        rekapKategori,
        kategoriList,
        kota: kota.trim() || 'Sendang Agung',
        tanggalLaporan,
      });
      onNotify('success', 'Berkas Excel berhasil diunduh', `LPJ periode ${bku.labelPeriode}`);
    } catch {
      onNotify('error', 'Gagal mengekspor Excel', 'Terjadi kesalahan saat menyusun berkas .xlsx.');
    }
  };

  const handleExportCsv = () => {
    try {
      exportLpjToCsv({
        pengaturan,
        tahunAjaran,
        bku,
        rekapKategori,
        kategoriList,
        kota: kota.trim() || 'Sendang Agung',
        tanggalLaporan,
      });
      onNotify('success', 'Berkas CSV berhasil diunduh', `LPJ periode ${bku.labelPeriode}`);
    } catch {
      onNotify('error', 'Gagal mengekspor CSV', 'Terjadi kesalahan saat menyusun berkas .csv.');
    }
  };

  const handleExportPdf = async () => {
    setDownloadingPdf(true);
    try {
      await exportLpjToPdf({
        pengaturan,
        logoSignedUrl,
        tahunAjaran,
        bku,
        rekapKategori,
        kategoriList,
        kota: kota.trim() || 'Sendang Agung',
        tanggalLaporan,
      });
      onNotify(
        'success',
        'Dokumen PDF LPJ berhasil diunduh',
        `LPJ periode ${bku.labelPeriode} dengan kop resmi ${pengaturan.nama_sekolah}`
      );
    } catch {
      onNotify(
        'error',
        'Gagal mengunduh PDF LPJ',
        'Terjadi kesalahan saat menyusun berkas PDF Laporan Pertanggungjawaban.'
      );
    } finally {
      setDownloadingPdf(false);
    }
  };

  let nomorRincianPengeluaran = 1;

  return (
    <div className="space-y-5">
      {/* Toolbar Kontrol (Disembunyikan saat cetak) */}
      <div className="no-print flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
            Laporan Pertanggungjawaban (LPJ)
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Dokumen resmi pertanggungjawaban keuangan Komite siap unduh PDF, cetak A4, dan ekspor
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-950/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#0f295c] hover:bg-blue-50/60"
          >
            <Download className="h-3.5 w-3.5 text-amber-600" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-950/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#0f295c] hover:bg-blue-50/60"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#1d4ed8]" />
            Unduh Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-950/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#0f295c] hover:bg-blue-50/60"
          >
            <Printer className="h-3.5 w-3.5 text-[#1d4ed8]" />
            Cetak A4
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-xs font-semibold whitespace-nowrap text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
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

      {/* Pengaturan Periode & Kota/Tanggal Tanda Tangan */}
      <div className="no-print rounded-xl border border-amber-400/35 bg-gradient-to-r from-white via-[#f8fbff] to-[#fdfaf0] p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="lpj-ta" className="block text-xs font-medium text-slate-600">
              Tahun Ajaran
            </label>
            <select
              id="lpj-ta"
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
            <label htmlFor="lpj-mode" className="block text-xs font-medium text-slate-600">
              Periode Laporan
            </label>
            <select
              id="lpj-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as LpjMode)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            >
              <option value="penuh">Tahun Ajaran Penuh</option>
              <option value="semester">Semesteran</option>
              <option value="bulanan">Bulanan</option>
            </select>
          </div>

          <div>
            {mode === 'bulanan' ? (
              <>
                <label htmlFor="lpj-bulan" className="block text-xs font-medium text-slate-600">
                  Bulan Laporan
                </label>
                <select
                  id="lpj-bulan"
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
              </>
            ) : mode === 'semester' ? (
              <>
                <label htmlFor="lpj-sem" className="block text-xs font-medium text-slate-600">
                  Semester
                </label>
                <select
                  id="lpj-sem"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value as 'ganjil' | 'genap')}
                  className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
                >
                  <option value="ganjil">Semester Ganjil (Jul–Des)</option>
                  <option value="genap">Semester Genap (Jan–Jun)</option>
                </select>
              </>
            ) : (
              <>
                <span className="block text-xs font-medium text-slate-600">Cakupan Data</span>
                <div className="mt-1 rounded-lg border border-blue-900/15 bg-blue-50/50 px-3 py-2 text-sm text-[#0f295c]">
                  Seluruh transaksi TA {tahunAjaran}
                </div>
              </>
            )}
          </div>

          <div>
            <label htmlFor="lpj-kota" className="block text-xs font-medium text-slate-600">
              Kota Pengesahan
            </label>
            <input
              id="lpj-kota"
              type="text"
              value={kota}
              onChange={(e) => setKota(e.target.value)}
              placeholder="Sendang Agung"
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lpj-tgl" className="block text-xs font-medium text-slate-600">
              Tanggal Pengesahan
            </label>
            <input
              id="lpj-tgl"
              type="date"
              value={tanggalLaporan}
              onChange={(e) => setTanggalLaporan(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Lembar Dokumen LPJ A4 */}
      <article className="lpj-print-sheet mx-auto max-w-4xl rounded-xl border border-amber-400/40 bg-white p-5 text-slate-900 shadow-sm sm:p-10">
        {/* a. KOP RESMI SMK MA'ARIF 1 SENDANG AGUNG */}
        <header className="border-b-4 border-double border-slate-900 pb-4">
          <div className="flex items-center justify-center gap-4">
            {logoSignedUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSignedUrl}
                alt={`Logo ${pengaturan.nama_sekolah}`}
                referrerPolicy="no-referrer"
                className="h-16 w-16 shrink-0 object-contain sm:h-20 sm:w-20"
              />
            )}
            <div className="text-center">
              <p className="text-[11px] font-bold tracking-wider text-slate-800 uppercase sm:text-xs">
                LEMBAGA PENDIDIKAN MA&rsquo;ARIF NAHDLATUL ULAMA
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-slate-950 uppercase sm:text-2xl">
                {pengaturan.nama_sekolah}
              </h2>
              <p className="mt-0.5 text-xs font-bold tracking-wide text-amber-800 uppercase sm:text-sm">
                {pengaturan.nama_organisasi}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-600">
                Kecamatan Sendang Agung, Kabupaten Lampung Tengah, Provinsi Lampung
              </p>
            </div>
          </div>
        </header>

        <div className="mt-4 text-center">
          <h3 className="text-sm font-bold tracking-wide text-slate-950 uppercase sm:text-base">
            LAPORAN PERTANGGUNGJAWABAN KEUANGAN KOMITE
          </h3>
          <p className="mt-0.5 text-xs text-slate-700">
            Periode: <strong>{bku.labelPeriode}</strong> · Tahun Ajaran:{' '}
            <strong>{tahunAjaran}</strong>
          </p>
        </div>

        {/* b. I. RINGKASAN KEUANGAN & i. TERBILANG */}
        <section className="mt-6 space-y-2.5">
          <h4 className="text-sm font-bold text-slate-900">I. RINGKASAN KEUANGAN</h4>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[480px] border-collapse border border-slate-400 text-xs print:min-w-0">
              <thead className="bg-slate-100 font-semibold text-slate-900">
                <tr>
                  <th className="border border-slate-400 px-3 py-2 text-left">Uraian</th>
                  <th className="border border-slate-400 px-3 py-2 text-right">Komite</th>
                  <th className="border border-slate-400 px-3 py-2 text-right">Seragam</th>
                  <th className="border border-slate-400 px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-400 px-3 py-2">Saldo Awal</td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.saldoAwalKomite)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.saldoAwalSeragam)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] font-semibold tabular-nums">
                    {formatRupiah(bku.saldoAwalTotal)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2">Penerimaan</td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.totalPenerimaanKomite)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.totalPenerimaanSeragam)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] font-semibold tabular-nums">
                    {formatRupiah(bku.totalPenerimaan)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2">Pengeluaran</td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.totalPengeluaranKomite)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.totalPengeluaranSeragam)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] font-semibold tabular-nums">
                    {formatRupiah(bku.totalPengeluaran)}
                  </td>
                </tr>
                <tr className="bg-slate-50 font-bold">
                  <td className="border border-slate-400 px-3 py-2">Saldo Akhir</td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.saldoAkhirKomite)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.saldoAkhirSeragam)}
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-right font-[family-name:var(--font-mono)] tabular-nums">
                    {formatRupiah(bku.saldoAkhirTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="rounded border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-slate-800">Saldo Akhir Total Terbilang: </span>
            <span className="italic text-slate-900">&ldquo;{terbilangRupiah(bku.saldoAkhirTotal)}&rdquo;</span>
          </div>
        </section>

        {/* c. II. RINCIAN PEMASUKAN */}
        <section className="mt-7 space-y-2.5">
          <h4 className="text-sm font-bold text-slate-900">II. RINCIAN PEMASUKAN</h4>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[560px] border-collapse border border-slate-400 text-xs print:min-w-0">
              <thead className="bg-slate-100 font-semibold text-slate-900">
                <tr>
                  <th className="w-9 border border-slate-400 px-2 py-2 text-center">No</th>
                  <th className="w-28 border border-slate-400 px-2.5 py-2 text-left">Tanggal</th>
                  <th className="w-36 border border-slate-400 px-2.5 py-2 text-left">Nomor Bukti</th>
                  <th className="w-24 border border-slate-400 px-2.5 py-2 text-left">Sumber Dana</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">Keterangan</th>
                  <th className="w-32 border border-slate-400 px-2.5 py-2 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {bku.inPeriodPemasukan.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="border border-slate-400 px-3 py-4 text-center text-slate-500">
                      Tidak ada pemasukan pada periode ini.
                    </td>
                  </tr>
                ) : (
                  bku.inPeriodPemasukan.map((p, idx) => (
                    <tr key={String(p.id)}>
                      <td className="border border-slate-400 px-2 py-1.5 text-center font-[family-name:var(--font-mono)] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 whitespace-nowrap">
                        {formatTanggalIndonesia(p.tanggal)}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 font-[family-name:var(--font-mono)]">
                        {p.nomor_bukti}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5">
                        {labelSumberDana(p.sumber)}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5">
                        {p.keterangan || 'Pemasukan'}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                        {formatRupiah(p.jumlah)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-50 font-semibold">
                <tr>
                  <td colSpan={5} className="border border-slate-400 px-2.5 py-1.5 text-right">
                    Subtotal Pemasukan Komite
                  </td>
                  <td className="border border-slate-400 px-2.5 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPenerimaanKomite)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="border border-slate-400 px-2.5 py-1.5 text-right">
                    Subtotal Pemasukan Seragam
                  </td>
                  <td className="border border-slate-400 px-2.5 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPenerimaanSeragam)}
                  </td>
                </tr>
                <tr className="bg-slate-100 font-bold">
                  <td colSpan={5} className="border border-slate-400 px-2.5 py-2 text-right">
                    Total Pemasukan
                  </td>
                  <td className="border border-slate-400 px-2.5 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPenerimaan)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* d. III. REKAPITULASI PENGELUARAN PER KATEGORI */}
        <section className="mt-7 space-y-2.5">
          <h4 className="text-sm font-bold text-slate-900">
            III. REKAPITULASI PENGELUARAN PER KATEGORI
          </h4>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[640px] border-collapse border border-slate-400 text-xs print:min-w-0">
              <thead className="bg-slate-100 font-semibold text-slate-900">
                <tr>
                  <th className="w-12 border border-slate-400 px-2 py-2 text-left">Kode</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">Nama Kategori</th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-right">Anggaran</th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-right">
                    Realisasi Komite
                  </th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-right">
                    Realisasi Seragam
                  </th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-right">
                    Total Realisasi
                  </th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-right">Sisa</th>
                  <th className="w-16 border border-slate-400 px-2 py-2 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {rekapKategori.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="border border-slate-400 px-3 py-4 text-center text-slate-500">
                      Belum ada data kategori atau anggaran.
                    </td>
                  </tr>
                ) : (
                  rekapKategori.map((r) => (
                    <tr key={String(r.kategori.id)}>
                      <td className="border border-slate-400 px-2 py-1.5 font-[family-name:var(--font-mono)]">
                        {r.kategori.kode}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5">{r.kategori.nama}</td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                        {formatRupiah(r.anggaran)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                        {formatRupiah(r.realisasiKomite)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                        {formatRupiah(r.realisasiSeragam)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] font-semibold whitespace-nowrap tabular-nums">
                        {formatRupiah(r.realisasiTotal)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                        {formatRupiah(r.sisa)}
                      </td>
                      <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                        {r.anggaran > 0
                          ? `${r.persentase.toFixed(1)}%`
                          : r.realisasiTotal > 0
                            ? '>100%'
                            : '0.0%'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-100 font-bold">
                <tr>
                  <td colSpan={2} className="border border-slate-400 px-2.5 py-2 text-right">
                    Total Keseluruhan
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(totalAnggaranRekap)}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPengeluaranKomite)}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPengeluaranSeragam)}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPengeluaran)}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(totalAnggaranRekap - bku.totalPengeluaran)}
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {totalAnggaranRekap > 0
                      ? `${((bku.totalPengeluaran / totalAnggaranRekap) * 100).toFixed(1)}%`
                      : '0.0%'}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* e. IV. RINCIAN PENGELUARAN (DIKELOMPOKKAN PER KATEGORI) */}
        <section className="mt-7 space-y-2.5">
          <h4 className="text-sm font-bold text-slate-900">IV. RINCIAN PENGELUARAN</h4>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[600px] border-collapse border border-slate-400 text-xs print:min-w-0">
              <thead className="bg-slate-100 font-semibold text-slate-900">
                <tr>
                  <th className="w-9 border border-slate-400 px-2 py-2 text-center">No</th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-left">Tanggal</th>
                  <th className="w-32 border border-slate-400 px-2 py-2 text-left">Nomor Bukti</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">Uraian</th>
                  <th className="w-20 border border-slate-400 px-2 py-2 text-left">Sumber</th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-left">Penerima</th>
                  <th className="w-28 border border-slate-400 px-2 py-2 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {groupedPengeluaran.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="border border-slate-400 px-3 py-4 text-center text-slate-500">
                      Tidak ada pengeluaran pada periode ini.
                    </td>
                  </tr>
                ) : (
                  groupedPengeluaran.map((grp) => (
                    <React.Fragment key={grp.kode}>
                      <tr className="bg-slate-50 font-semibold text-slate-900">
                        <td colSpan={7} className="border border-slate-400 px-2.5 py-1.5">
                          Kategori {grp.kode} — {grp.nama}
                        </td>
                      </tr>
                      {grp.items.map((item) => {
                        const currentNo = nomorRincianPengeluaran++;
                        return (
                          <tr key={String(item.id)}>
                            <td className="border border-slate-400 px-2 py-1.5 text-center font-[family-name:var(--font-mono)] tabular-nums">
                              {currentNo}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 whitespace-nowrap">
                              {formatTanggalIndonesia(item.tanggal)}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 font-[family-name:var(--font-mono)]">
                              {item.nomor_bukti}
                            </td>
                            <td className="border border-slate-400 px-2.5 py-1.5">{item.uraian}</td>
                            <td className="border border-slate-400 px-2 py-1.5">
                              {labelSumberDana(item.sumber)}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5">
                              {item.penerima || '-'}
                            </td>
                            <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                              {formatRupiah(item.jumlah)}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-slate-50/70 font-semibold">
                        <td colSpan={6} className="border border-slate-400 px-2.5 py-1.5 text-right">
                          Subtotal Kategori {grp.kode}
                        </td>
                        <td className="border border-slate-400 px-2 py-1.5 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                          {formatRupiah(grp.subtotal)}
                        </td>
                      </tr>
                    </React.Fragment>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-100 font-bold">
                <tr>
                  <td colSpan={6} className="border border-slate-400 px-2.5 py-2 text-right">
                    Total Pengeluaran
                  </td>
                  <td className="border border-slate-400 px-2 py-2 text-right font-[family-name:var(--font-mono)] whitespace-nowrap tabular-nums">
                    {formatRupiah(bku.totalPengeluaran)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* f. V. DAFTAR BUKTI PENDUKUNG */}
        <section className="mt-7 space-y-2.5">
          <h4 className="text-sm font-bold text-slate-900">V. DAFTAR BUKTI PENDUKUNG</h4>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[480px] border-collapse border border-slate-400 text-xs print:min-w-0">
              <thead className="bg-slate-100 font-semibold text-slate-900">
                <tr>
                  <th className="w-9 border border-slate-400 px-2 py-2 text-center">No</th>
                  <th className="w-28 border border-slate-400 px-2.5 py-2 text-left">Tanggal</th>
                  <th className="w-36 border border-slate-400 px-2.5 py-2 text-left">Nomor Bukti</th>
                  <th className="border border-slate-400 px-2.5 py-2 text-left">Uraian Transaksi</th>
                  <th className="w-28 border border-slate-400 px-2.5 py-2 text-center">
                    Status Lampiran
                  </th>
                </tr>
              </thead>
              <tbody>
                {bku.inPeriodPengeluaran.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="border border-slate-400 px-3 py-4 text-center text-slate-500">
                      Tidak ada dokumen bukti pengeluaran pada periode ini.
                    </td>
                  </tr>
                ) : (
                  bku.inPeriodPengeluaran.map((item, idx) => (
                    <tr key={`bukti-${item.id}`}>
                      <td className="border border-slate-400 px-2 py-1.5 text-center font-[family-name:var(--font-mono)] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 whitespace-nowrap">
                        {formatTanggalIndonesia(item.tanggal)}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5 font-[family-name:var(--font-mono)]">
                        {item.nomor_bukti}
                      </td>
                      <td className="border border-slate-400 px-2.5 py-1.5">{item.uraian}</td>
                      <td className="border border-slate-400 px-2.5 py-1.5 text-center font-medium">
                        {item.bukti_url ? 'Ada' : 'Tidak Ada'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* g. VI. PERNYATAAN & h. TANDA TANGAN */}
        <section className="avoid-break mt-8 space-y-6 text-xs leading-relaxed text-slate-900">
          <div>
            <h4 className="text-sm font-bold text-slate-900">VI. PERNYATAAN</h4>
            <p className="mt-1.5">
              Demikian laporan ini dibuat dengan sebenarnya disertai bukti-bukti yang sah untuk dapat
              dipergunakan sebagaimana mestinya.
            </p>
          </div>

          <div className="text-right">
            <p>
              {kota.trim() || 'Sendang Agung'}, {formatTanggalIndonesia(tanggalLaporan)}
            </p>
          </div>

          {/* Tanda Tangan Ketua & Bendahara */}
          <div className="grid grid-cols-2 gap-6 pt-1 text-center">
            <div>
              <p className="font-medium">Ketua Komite</p>
              <div className="h-16" />
              <p className="font-bold underline">
                {pengaturan.nama_ketua_komite || '........................................'}
              </p>
            </div>
            <div>
              <p className="font-medium">Bendahara Komite</p>
              <div className="h-16" />
              <p className="font-bold underline">
                {pengaturan.nama_bendahara || '........................................'}
              </p>
            </div>
          </div>

          {/* Mengetahui Kepala Sekolah */}
          <div className="pt-4 text-center">
            <p>Mengetahui,</p>
            <p className="font-medium">Kepala {pengaturan.nama_sekolah}</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {pengaturan.nama_kepala_sekolah || '........................................'}
            </p>
            {pengaturan.nip_kepala_sekolah && (
              <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[11px]">
                NIP. {pengaturan.nip_kepala_sekolah}
              </p>
            )}
          </div>
        </section>
      </article>
    </div>
  );
}
