import * as XLSX from 'xlsx';
import { BkuResult, Kategori, Pengaturan, Pengeluaran, RekapKategoriItem } from './types';
import {
  formatRupiah,
  formatTanggalIndonesia,
  labelSumberDana,
  terbilangRupiah,
} from './format';

export interface LpjExportParams {
  pengaturan: Pengaturan;
  tahunAjaran: string;
  bku: BkuResult;
  rekapKategori: RekapKategoriItem[];
  kategoriList: Kategori[];
  kota: string;
  tanggalLaporan: string;
}

export function exportLpjToExcel(params: LpjExportParams): void {
  const { pengaturan, tahunAjaran, bku, rekapKategori, kategoriList, kota, tanggalLaporan } =
    params;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Ringkasan Keuangan
  const ringkasanRows: (string | number)[][] = [
    [pengaturan.nama_organisasi.toUpperCase()],
    [pengaturan.nama_sekolah.toUpperCase()],
    ['LAPORAN PERTANGGUNGJAWABAN KEUANGAN KOMITE'],
    [`Periode: ${bku.labelPeriode} | Tahun Ajaran: ${tahunAjaran}`],
    [],
    ['I. RINGKASAN KEUANGAN'],
    ['Uraian', 'Komite (Rp)', 'Seragam (Rp)', 'Total (Rp)'],
    ['Saldo Awal', bku.saldoAwalKomite, bku.saldoAwalSeragam, bku.saldoAwalTotal],
    ['Penerimaan', bku.totalPenerimaanKomite, bku.totalPenerimaanSeragam, bku.totalPenerimaan],
    ['Pengeluaran', bku.totalPengeluaranKomite, bku.totalPengeluaranSeragam, bku.totalPengeluaran],
    ['Saldo Akhir', bku.saldoAkhirKomite, bku.saldoAkhirSeragam, bku.saldoAkhirTotal],
    [],
    ['Terbilang Saldo Akhir Total:', terbilangRupiah(bku.saldoAkhirTotal)],
    [],
    [`${kota}, ${formatTanggalIndonesia(tanggalLaporan)}`],
    ['Ketua Komite', '', 'Bendahara Komite'],
    [pengaturan.nama_ketua_komite || '-', '', pengaturan.nama_bendahara || '-'],
    [],
    ['Mengetahui, Kepala Sekolah'],
    [pengaturan.nama_kepala_sekolah || '-'],
    [pengaturan.nip_kepala_sekolah ? `NIP. ${pengaturan.nip_kepala_sekolah}` : ''],
  ];
  const wsRingkasan = XLSX.utils.aoa_to_sheet(ringkasanRows);
  wsRingkasan['!cols'] = [{ wch: 32 }, { wch: 20 }, { wch: 20 }, { wch: 22 }];
  XLSX.utils.book_append_sheet(wb, wsRingkasan, 'Ringkasan');

  // Sheet 2: Rincian Pemasukan
  const pemasukanRows: (string | number)[][] = [
    ['II. RINCIAN PEMASUKAN'],
    [`Periode: ${bku.labelPeriode} (${tahunAjaran})`],
    [],
    ['No', 'Tanggal', 'Nomor Bukti', 'Sumber Dana', 'Keterangan', 'Jumlah (Rp)'],
  ];
  bku.inPeriodPemasukan.forEach((p, idx) => {
    pemasukanRows.push([
      idx + 1,
      formatTanggalIndonesia(p.tanggal),
      p.nomor_bukti,
      labelSumberDana(p.sumber),
      p.keterangan || 'Pemasukan',
      Math.round(Number(p.jumlah) || 0),
    ]);
  });
  pemasukanRows.push([]);
  pemasukanRows.push(['', '', '', '', 'Subtotal Komite', bku.totalPenerimaanKomite]);
  pemasukanRows.push(['', '', '', '', 'Subtotal Seragam', bku.totalPenerimaanSeragam]);
  pemasukanRows.push(['', '', '', '', 'Total Pemasukan', bku.totalPenerimaan]);

  const wsPemasukan = XLSX.utils.aoa_to_sheet(pemasukanRows);
  wsPemasukan['!cols'] = [
    { wch: 6 },
    { wch: 18 },
    { wch: 22 },
    { wch: 14 },
    { wch: 38 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPemasukan, 'Rincian Pemasukan');

  // Sheet 3: Rekap Kategori
  const rekapRows: (string | number)[][] = [
    ['III. REKAPITULASI PENGELUARAN PER KATEGORI'],
    [`Periode: ${bku.labelPeriode} (${tahunAjaran})`],
    [],
    [
      'Kode',
      'Nama Kategori',
      'Anggaran (Rp)',
      'Realisasi Komite (Rp)',
      'Realisasi Seragam (Rp)',
      'Total Realisasi (Rp)',
      'Sisa Anggaran (Rp)',
      '% Terpakai',
    ],
  ];
  let sumAnggaran = 0;
  let sumRealKomite = 0;
  let sumRealSeragam = 0;
  let sumRealTotal = 0;

  for (const r of rekapKategori) {
    sumAnggaran += r.anggaran;
    sumRealKomite += r.realisasiKomite;
    sumRealSeragam += r.realisasiSeragam;
    sumRealTotal += r.realisasiTotal;
    rekapRows.push([
      r.kategori.kode,
      r.kategori.nama,
      r.anggaran,
      r.realisasiKomite,
      r.realisasiSeragam,
      r.realisasiTotal,
      r.sisa,
      r.anggaran > 0 ? `${r.persentase.toFixed(1)}%` : r.realisasiTotal > 0 ? '>100%' : '0.0%',
    ]);
  }
  rekapRows.push([
    '',
    'TOTAL',
    sumAnggaran,
    sumRealKomite,
    sumRealSeragam,
    sumRealTotal,
    sumAnggaran - sumRealTotal,
    sumAnggaran > 0 ? `${((sumRealTotal / sumAnggaran) * 100).toFixed(1)}%` : '0.0%',
  ]);
  const wsRekap = XLSX.utils.aoa_to_sheet(rekapRows);
  wsRekap['!cols'] = [
    { wch: 8 },
    { wch: 32 },
    { wch: 18 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
    { wch: 18 },
    { wch: 12 },
  ];
  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Kategori');

  // Sheet 4: Rincian Pengeluaran per Kategori
  const pengeluaranRows: (string | number)[][] = [
    ['IV. RINCIAN PENGELUARAN PER KATEGORI'],
    [`Periode: ${bku.labelPeriode} (${tahunAjaran})`],
    [],
    ['No', 'Tanggal', 'Nomor Bukti', 'Uraian', 'Sumber Dana', 'Penerima', 'Jumlah (Rp)'],
  ];

  const grouped = groupPengeluaranByKategori(bku.inPeriodPengeluaran, kategoriList);
  let nomorUrut = 1;
  for (const grp of grouped) {
    pengeluaranRows.push([`Kategori ${grp.kode} - ${grp.nama}`]);
    for (const item of grp.items) {
      pengeluaranRows.push([
        nomorUrut++,
        formatTanggalIndonesia(item.tanggal),
        item.nomor_bukti,
        item.uraian,
        labelSumberDana(item.sumber),
        item.penerima || '-',
        Math.round(Number(item.jumlah) || 0),
      ]);
    }
    pengeluaranRows.push(['', '', '', '', '', `Subtotal ${grp.kode}`, grp.subtotal]);
    pengeluaranRows.push([]);
  }
  pengeluaranRows.push(['', '', '', '', '', 'TOTAL PENGELUARAN', bku.totalPengeluaran]);

  const wsPengeluaran = XLSX.utils.aoa_to_sheet(pengeluaranRows);
  wsPengeluaran['!cols'] = [
    { wch: 6 },
    { wch: 18 },
    { wch: 22 },
    { wch: 38 },
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsPengeluaran, 'Rincian Pengeluaran');

  // Sheet 5: Daftar Bukti Pendukung
  const buktiRows: (string | number)[][] = [
    ['V. DAFTAR BUKTI PENDUKUNG PENGELUARAN'],
    [`Periode: ${bku.labelPeriode} (${tahunAjaran})`],
    [],
    ['No', 'Tanggal', 'Nomor Bukti', 'Uraian', 'Status Lampiran'],
  ];
  bku.inPeriodPengeluaran.forEach((item, idx) => {
    buktiRows.push([
      idx + 1,
      formatTanggalIndonesia(item.tanggal),
      item.nomor_bukti,
      item.uraian,
      item.bukti_url ? 'Ada' : 'Tidak Ada',
    ]);
  });
  const wsBukti = XLSX.utils.aoa_to_sheet(buktiRows);
  wsBukti['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 22 }, { wch: 42 }, { wch: 18 }];
  XLSX.utils.book_append_sheet(wb, wsBukti, 'Daftar Bukti');

  const safeTa = tahunAjaran.replace(/[^a-zA-Z0-9]/g, '-');
  XLSX.writeFile(wb, `LPJ-Komite-${safeTa}.xlsx`);
}

export function exportLpjToCsv(params: LpjExportParams): void {
  const { pengaturan, tahunAjaran, bku, rekapKategori, kategoriList } = params;
  const lines: string[][] = [];

  lines.push([pengaturan.nama_organisasi]);
  lines.push([pengaturan.nama_sekolah]);
  lines.push(['LAPORAN PERTANGGUNGJAWABAN KEUANGAN KOMITE']);
  lines.push([`Periode: ${bku.labelPeriode}`, `Tahun Ajaran: ${tahunAjaran}`]);
  lines.push([]);

  lines.push(['I. RINGKASAN KEUANGAN']);
  lines.push(['Uraian', 'Komite', 'Seragam', 'Total']);
  lines.push([
    'Saldo Awal',
    String(bku.saldoAwalKomite),
    String(bku.saldoAwalSeragam),
    String(bku.saldoAwalTotal),
  ]);
  lines.push([
    'Penerimaan',
    String(bku.totalPenerimaanKomite),
    String(bku.totalPenerimaanSeragam),
    String(bku.totalPenerimaan),
  ]);
  lines.push([
    'Pengeluaran',
    String(bku.totalPengeluaranKomite),
    String(bku.totalPengeluaranSeragam),
    String(bku.totalPengeluaran),
  ]);
  lines.push([
    'Saldo Akhir',
    String(bku.saldoAkhirKomite),
    String(bku.saldoAkhirSeragam),
    String(bku.saldoAkhirTotal),
  ]);
  lines.push(['Terbilang Saldo Akhir Total', `${formatRupiah(bku.saldoAkhirTotal)} (${terbilangRupiah(bku.saldoAkhirTotal)})`]);
  lines.push([]);

  lines.push(['II. RINCIAN PEMASUKAN']);
  lines.push(['No', 'Tanggal', 'Nomor Bukti', 'Sumber Dana', 'Keterangan', 'Jumlah']);
  bku.inPeriodPemasukan.forEach((p, i) => {
    lines.push([
      String(i + 1),
      formatTanggalIndonesia(p.tanggal),
      p.nomor_bukti,
      labelSumberDana(p.sumber),
      p.keterangan || 'Pemasukan',
      String(Math.round(Number(p.jumlah) || 0)),
    ]);
  });
  lines.push(['', '', '', '', 'Subtotal Komite', String(bku.totalPenerimaanKomite)]);
  lines.push(['', '', '', '', 'Subtotal Seragam', String(bku.totalPenerimaanSeragam)]);
  lines.push(['', '', '', '', 'Total Pemasukan', String(bku.totalPenerimaan)]);
  lines.push([]);

  lines.push(['III. REKAPITULASI PENGELUARAN PER KATEGORI']);
  lines.push([
    'Kode',
    'Nama Kategori',
    'Anggaran',
    'Realisasi Komite',
    'Realisasi Seragam',
    'Total Realisasi',
    'Sisa',
    'Persentase Terpakai',
  ]);
  for (const r of rekapKategori) {
    lines.push([
      r.kategori.kode,
      r.kategori.nama,
      String(r.anggaran),
      String(r.realisasiKomite),
      String(r.realisasiSeragam),
      String(r.realisasiTotal),
      String(r.sisa),
      r.anggaran > 0 ? `${r.persentase.toFixed(1)}%` : r.realisasiTotal > 0 ? '>100%' : '0.0%',
    ]);
  }
  lines.push([]);

  lines.push(['IV. RINCIAN PENGELUARAN']);
  lines.push(['Kategori', 'No', 'Tanggal', 'Nomor Bukti', 'Uraian', 'Sumber Dana', 'Penerima', 'Jumlah']);
  const grouped = groupPengeluaranByKategori(bku.inPeriodPengeluaran, kategoriList);
  let no = 1;
  for (const g of grouped) {
    for (const item of g.items) {
      lines.push([
        `${g.kode} - ${g.nama}`,
        String(no++),
        formatTanggalIndonesia(item.tanggal),
        item.nomor_bukti,
        item.uraian,
        labelSumberDana(item.sumber),
        item.penerima || '-',
        String(Math.round(Number(item.jumlah) || 0)),
      ]);
    }
    lines.push([`${g.kode} - ${g.nama}`, '', '', '', '', '', 'Subtotal', String(g.subtotal)]);
  }
  lines.push([]);

  lines.push(['V. DAFTAR BUKTI PENDUKUNG']);
  lines.push(['No', 'Tanggal', 'Nomor Bukti', 'Uraian', 'Status Lampiran']);
  bku.inPeriodPengeluaran.forEach((item, idx) => {
    lines.push([
      String(idx + 1),
      formatTanggalIndonesia(item.tanggal),
      item.nomor_bukti,
      item.uraian,
      item.bukti_url ? 'Ada' : 'Tidak Ada',
    ]);
  });

  const csvContent =
    '\uFEFF' +
    lines
      .map((row) =>
        row
          .map((cell) => {
            const escaped = String(cell ?? '').replace(/"/g, '""');
            return `"${escaped}"`;
          })
          .join(',')
      )
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeTa = tahunAjaran.replace(/[^a-zA-Z0-9]/g, '-');
  link.href = url;
  link.download = `LPJ-Komite-${safeTa}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function groupPengeluaranByKategori(
  pengeluaranList: Pengeluaran[],
  kategoriList: Kategori[]
) {
  const katMap = new Map<string, Kategori>();
  for (const k of kategoriList) {
    katMap.set(String(k.id), k);
  }

  const groupsMap = new Map<
    string,
    { kode: string; nama: string; items: Pengeluaran[]; subtotal: number }
  >();

  for (const item of pengeluaranList) {
    const key = String(item.kategori_id);
    const kat = katMap.get(key);
    const kode = kat?.kode || '-';
    const nama = kat?.nama || 'Lainnya';
    if (!groupsMap.has(key)) {
      groupsMap.set(key, { kode, nama, items: [], subtotal: 0 });
    }
    const g = groupsMap.get(key)!;
    g.items.push(item);
    g.subtotal += Math.round(Number(item.jumlah) || 0);
  }

  return Array.from(groupsMap.values()).sort((a, b) =>
    a.kode.localeCompare(b.kode, 'id', { numeric: true })
  );
}
