import {
  Anggaran,
  BkuResult,
  BkuRow,
  Kategori,
  Pemasukan,
  Pengeluaran,
  PeriodeFilter,
  RekapKategoriItem,
  SaldoAwal,
  SumberDana,
} from './types';
import { formatBulanTahun, formatTanggalIndonesia, NAMA_BULAN_SINGKAT } from './format';

export interface RingkasanSaldo {
  saldoAwalKomite: number;
  saldoAwalSeragam: number;
  pemasukanKomite: number;
  pemasukanSeragam: number;
  pengeluaranKomite: number;
  pengeluaranSeragam: number;
  saldoKomite: number;
  saldoSeragam: number;
  totalPemasukan: number;
  totalPengeluaran: number;
  totalKas: number;
}

/**
 * Hitung saldo sumber dana untuk satu tahun ajaran:
 * Saldo sumber dana = saldo awal + total pemasukan - total pengeluaran
 */
export function hitungRingkasanSaldo(
  saldoAwalList: SaldoAwal[],
  pemasukanList: Pemasukan[],
  pengeluaranList: Pengeluaran[]
): RingkasanSaldo {
  const saldoAwalKomite = Math.round(
    Number(saldoAwalList.find((s) => s.sumber === 'komite')?.jumlah ?? 0)
  );
  const saldoAwalSeragam = Math.round(
    Number(saldoAwalList.find((s) => s.sumber === 'seragam')?.jumlah ?? 0)
  );

  let pemasukanKomite = 0;
  let pemasukanSeragam = 0;
  for (const p of pemasukanList) {
    const jml = Math.round(Number(p.jumlah) || 0);
    if (p.sumber === 'komite') pemasukanKomite += jml;
    else if (p.sumber === 'seragam') pemasukanSeragam += jml;
  }

  let pengeluaranKomite = 0;
  let pengeluaranSeragam = 0;
  for (const k of pengeluaranList) {
    const jml = Math.round(Number(k.jumlah) || 0);
    if (k.sumber === 'komite') pengeluaranKomite += jml;
    else if (k.sumber === 'seragam') pengeluaranSeragam += jml;
  }

  const saldoKomite = saldoAwalKomite + pemasukanKomite - pengeluaranKomite;
  const saldoSeragam = saldoAwalSeragam + pemasukanSeragam - pengeluaranSeragam;

  return {
    saldoAwalKomite,
    saldoAwalSeragam,
    pemasukanKomite,
    pemasukanSeragam,
    pengeluaranKomite,
    pengeluaranSeragam,
    saldoKomite,
    saldoSeragam,
    totalPemasukan: pemasukanKomite + pemasukanSeragam,
    totalPengeluaran: pengeluaranKomite + pengeluaranSeragam,
    totalKas: saldoKomite + saldoSeragam,
  };
}

/**
 * Hitung sisa saldo efektif yang tersedia saat menambah atau mengedit pengeluaran.
 */
export function hitungSisaSaldoTersedia(
  sumber: SumberDana,
  ringkasan: RingkasanSaldo,
  editingPengeluaran?: Pengeluaran | null
): number {
  const current = sumber === 'komite' ? ringkasan.saldoKomite : ringkasan.saldoSeragam;
  if (editingPengeluaran && editingPengeluaran.sumber === sumber) {
    return current + Math.round(Number(editingPengeluaran.jumlah) || 0);
  }
  return current;
}

/**
 * Ambil tahun awal dan akhir dari format tahun ajaran (contoh "2026/2027" -> [2026, 2027])
 */
export function parseTahunAjaran(tahunAjaran: string): [number, number] {
  const match = tahunAjaran.match(/(\d{4})\s*\/\s*(\d{4})/);
  if (match) {
    return [parseInt(match[1], 10), parseInt(match[2], 10)];
  }
  const singleYear = parseInt(tahunAjaran, 10);
  if (!Number.isNaN(singleYear)) {
    return [singleYear, singleYear + 1];
  }
  const nowYear = new Date().getFullYear();
  return [nowYear, nowYear + 1];
}

/**
 * Daftar bulan standar dalam tahun ajaran (Juli tahun1 s/d Juni tahun2) ditambah bulan ekstra dari transaksi
 */
export function daftarBulanTahunAjaran(
  tahunAjaran: string,
  pemasukanList: Pemasukan[] = [],
  pengeluaranList: Pengeluaran[] = []
): string[] {
  const [y1, y2] = parseTahunAjaran(tahunAjaran);
  const set = new Set<string>();
  for (let m = 7; m <= 12; m++) {
    set.add(`${y1}-${String(m).padStart(2, '0')}`);
  }
  for (let m = 1; m <= 6; m++) {
    set.add(`${y2}-${String(m).padStart(2, '0')}`);
  }
  for (const p of pemasukanList) {
    if (p.tanggal && p.tanggal.length >= 7) set.add(p.tanggal.slice(0, 7));
  }
  for (const k of pengeluaranList) {
    if (k.tanggal && k.tanggal.length >= 7) set.add(k.tanggal.slice(0, 7));
  }
  return Array.from(set).sort();
}

/**
 * Tentukan rentang tanggal [startDate, endDate] berdasarkan filter periode
 */
export function getRentangPeriode(
  tahunAjaran: string,
  filter: PeriodeFilter
): { startDate: string | null; endDate: string | null; label: string } {
  const [y1, y2] = parseTahunAjaran(tahunAjaran);

  if (filter.mode === 'bulanan' && filter.bulanTahun) {
    const [yStr, mStr] = filter.bulanTahun.split('-');
    const y = parseInt(yStr, 10);
    const m = parseInt(mStr, 10);
    const lastDay = new Date(y, m, 0).getDate();
    return {
      startDate: `${filter.bulanTahun}-01`,
      endDate: `${filter.bulanTahun}-${String(lastDay).padStart(2, '0')}`,
      label: `Bulan ${formatBulanTahun(filter.bulanTahun)}`,
    };
  }

  if (filter.mode === 'semester') {
    if (filter.semester === 'genap') {
      return {
        startDate: `${y2}-01-01`,
        endDate: `${y2}-06-30`,
        label: `Semester Genap (Januari – Juni ${y2})`,
      };
    }
    return {
      startDate: `${y1}-07-01`,
      endDate: `${y1}-12-31`,
      label: `Semester Ganjil (Juli – Desember ${y1})`,
    };
  }

  if (filter.mode === 'rentang') {
    const s = filter.tanggalMulai || null;
    const e = filter.tanggalSelesai || null;
    let label = `Tahun Ajaran ${tahunAjaran}`;
    if (s && e) {
      label = `${formatTanggalIndonesia(s)} s.d. ${formatTanggalIndonesia(e)}`;
    } else if (s) {
      label = `Mulai ${formatTanggalIndonesia(s)}`;
    } else if (e) {
      label = `Sampai ${formatTanggalIndonesia(e)}`;
    }
    return { startDate: s, endDate: e, label };
  }

  return {
    startDate: null,
    endDate: null,
    label: `Tahun Ajaran Penuh (${tahunAjaran})`,
  };
}

interface InternalEvent {
  jenis: 'pemasukan' | 'pengeluaran';
  id: string;
  tanggal: string;
  nomor_bukti: string;
  uraian: string;
  sumber: SumberDana;
  jumlah: number;
  created_at: string;
  rawPemasukan?: Pemasukan;
  rawPengeluaran?: Pengeluaran;
}

/**
 * Bangun Buku Kas Umum (BKU) kronologis dengan saldo berjalan per baris
 * dan dukungan pemotongan periode (bulanan, semester, rentang tanggal, atau tahun ajaran penuh).
 */
export function buildBku(
  tahunAjaran: string,
  saldoAwalList: SaldoAwal[],
  pemasukanList: Pemasukan[],
  pengeluaranList: Pengeluaran[],
  kategoriList: Kategori[],
  filter: PeriodeFilter
): BkuResult {
  const katMap = new Map<string, Kategori>();
  for (const k of kategoriList) {
    katMap.set(String(k.id), k);
  }

  const baseKomite = Math.round(
    Number(saldoAwalList.find((s) => s.sumber === 'komite')?.jumlah ?? 0)
  );
  const baseSeragam = Math.round(
    Number(saldoAwalList.find((s) => s.sumber === 'seragam')?.jumlah ?? 0)
  );

  const events: InternalEvent[] = [];

  for (const p of pemasukanList) {
    events.push({
      jenis: 'pemasukan',
      id: `in-${p.id}`,
      tanggal: p.tanggal.slice(0, 10),
      nomor_bukti: p.nomor_bukti,
      uraian: p.keterangan && p.keterangan.trim() ? p.keterangan.trim() : 'Pemasukan',
      sumber: p.sumber,
      jumlah: Math.round(Number(p.jumlah) || 0),
      created_at: p.created_at || '',
      rawPemasukan: p,
    });
  }

  for (const k of pengeluaranList) {
    const kat = katMap.get(String(k.kategori_id));
    const prefix = kat ? `[${kat.kode}] ` : '';
    events.push({
      jenis: 'pengeluaran',
      id: `out-${k.id}`,
      tanggal: k.tanggal.slice(0, 10),
      nomor_bukti: k.nomor_bukti,
      uraian: `${prefix}${k.uraian}`,
      sumber: k.sumber,
      jumlah: Math.round(Number(k.jumlah) || 0),
      created_at: k.created_at || '',
      rawPengeluaran: k,
    });
  }

  // Urutan kronologis: tanggal ASC, pemasukan sebelum pengeluaran di tanggal sama, created_at ASC, nomor_bukti ASC
  events.sort((a, b) => {
    if (a.tanggal !== b.tanggal) return a.tanggal.localeCompare(b.tanggal);
    if (a.jenis !== b.jenis) return a.jenis === 'pemasukan' ? -1 : 1;
    if (a.created_at !== b.created_at) return a.created_at.localeCompare(b.created_at);
    return a.nomor_bukti.localeCompare(b.nomor_bukti);
  });

  const { startDate, endDate, label } = getRentangPeriode(tahunAjaran, filter);

  let saldoAwalKomite = baseKomite;
  let saldoAwalSeragam = baseSeragam;

  const rows: BkuRow[] = [];
  const inPeriodPemasukan: Pemasukan[] = [];
  const inPeriodPengeluaran: Pengeluaran[] = [];

  let runKomite = baseKomite;
  let runSeragam = baseSeragam;

  let totalPenerimaanKomite = 0;
  let totalPenerimaanSeragam = 0;
  let totalPengeluaranKomite = 0;
  let totalPengeluaranSeragam = 0;

  for (const ev of events) {
    if (startDate && ev.tanggal < startDate) {
      // Transaksi sebelum periode memengaruhi saldo awal periode tersebut
      if (ev.jenis === 'pemasukan') {
        if (ev.sumber === 'komite') {
          saldoAwalKomite += ev.jumlah;
          runKomite += ev.jumlah;
        } else {
          saldoAwalSeragam += ev.jumlah;
          runSeragam += ev.jumlah;
        }
      } else {
        if (ev.sumber === 'komite') {
          saldoAwalKomite -= ev.jumlah;
          runKomite -= ev.jumlah;
        } else {
          saldoAwalSeragam -= ev.jumlah;
          runSeragam -= ev.jumlah;
        }
      }
      continue;
    }

    if (endDate && ev.tanggal > endDate) {
      continue;
    }

    let penerimaan = 0;
    let pengeluaran = 0;

    if (ev.jenis === 'pemasukan') {
      penerimaan = ev.jumlah;
      if (ev.sumber === 'komite') {
        runKomite += ev.jumlah;
        totalPenerimaanKomite += ev.jumlah;
      } else {
        runSeragam += ev.jumlah;
        totalPenerimaanSeragam += ev.jumlah;
      }
      if (ev.rawPemasukan) inPeriodPemasukan.push(ev.rawPemasukan);
    } else {
      pengeluaran = ev.jumlah;
      if (ev.sumber === 'komite') {
        runKomite -= ev.jumlah;
        totalPengeluaranKomite += ev.jumlah;
      } else {
        runSeragam -= ev.jumlah;
        totalPengeluaranSeragam += ev.jumlah;
      }
      if (ev.rawPengeluaran) inPeriodPengeluaran.push(ev.rawPengeluaran);
    }

    rows.push({
      no: rows.length + 1,
      id: ev.id,
      jenis: ev.jenis,
      tanggal: ev.tanggal,
      nomor_bukti: ev.nomor_bukti,
      uraian: ev.uraian,
      sumber: ev.sumber,
      penerimaan,
      pengeluaran,
      saldoKomite: runKomite,
      saldoSeragam: runSeragam,
      saldoTotal: runKomite + runSeragam,
    });
  }

  return {
    labelPeriode: label,
    saldoAwalKomite,
    saldoAwalSeragam,
    saldoAwalTotal: saldoAwalKomite + saldoAwalSeragam,
    rows,
    totalPenerimaanKomite,
    totalPenerimaanSeragam,
    totalPenerimaan: totalPenerimaanKomite + totalPenerimaanSeragam,
    totalPengeluaranKomite,
    totalPengeluaranSeragam,
    totalPengeluaran: totalPengeluaranKomite + totalPengeluaranSeragam,
    saldoAkhirKomite: runKomite,
    saldoAkhirSeragam: runSeragam,
    saldoAkhirTotal: runKomite + runSeragam,
    inPeriodPemasukan,
    inPeriodPengeluaran,
  };
}

/**
 * Hitung rekapitulasi anggaran vs realisasi pengeluaran per kategori
 */
export function hitungRekapKategori(
  kategoriList: Kategori[],
  anggaranList: Anggaran[],
  pengeluaranList: Pengeluaran[]
): RekapKategoriItem[] {
  const anggaranMap = new Map<string, number>();
  for (const a of anggaranList) {
    anggaranMap.set(String(a.kategori_id), Math.round(Number(a.jumlah) || 0));
  }

  const realKomiteMap = new Map<string, number>();
  const realSeragamMap = new Map<string, number>();

  for (const k of pengeluaranList) {
    const key = String(k.kategori_id);
    const jml = Math.round(Number(k.jumlah) || 0);
    if (k.sumber === 'komite') {
      realKomiteMap.set(key, (realKomiteMap.get(key) || 0) + jml);
    } else {
      realSeragamMap.set(key, (realSeragamMap.get(key) || 0) + jml);
    }
  }

  const sortedKat = [...kategoriList].sort((a, b) =>
    a.kode.localeCompare(b.kode, 'id', { numeric: true })
  );

  return sortedKat
    .filter((kat) => {
      const key = String(kat.id);
      const hasTx = (realKomiteMap.get(key) || 0) + (realSeragamMap.get(key) || 0) > 0;
      const hasBudget = (anggaranMap.get(key) || 0) > 0;
      return kat.aktif || hasTx || hasBudget;
    })
    .map((kategori) => {
      const key = String(kategori.id);
      const anggaran = anggaranMap.get(key) || 0;
      const realisasiKomite = realKomiteMap.get(key) || 0;
      const realisasiSeragam = realSeragamMap.get(key) || 0;
      const realisasiTotal = realisasiKomite + realisasiSeragam;
      const sisa = anggaran - realisasiTotal;

      let persentase = 0;
      if (anggaran > 0) {
        persentase = (realisasiTotal / anggaran) * 100;
      } else if (realisasiTotal > 0) {
        persentase = 100.1; // Melebihi anggaran Rp 0
      }

      let status: 'aman' | 'hampir_habis' | 'melebihi' = 'aman';
      if (persentase > 100) {
        status = 'melebihi';
      } else if (persentase >= 80) {
        status = 'hampir_habis';
      }

      return {
        kategori,
        anggaran,
        realisasiKomite,
        realisasiSeragam,
        realisasiTotal,
        sisa,
        persentase,
        status,
      };
    });
}

export interface BulananChartPoint {
  ym: string;
  label: string;
  pemasukan: number;
  pengeluaran: number;
}

export function hitungGrafikBulanan(
  tahunAjaran: string,
  pemasukanList: Pemasukan[],
  pengeluaranList: Pengeluaran[]
): BulananChartPoint[] {
  const months = daftarBulanTahunAjaran(tahunAjaran, pemasukanList, pengeluaranList);
  const inMap = new Map<string, number>();
  const outMap = new Map<string, number>();

  for (const p of pemasukanList) {
    const ym = p.tanggal.slice(0, 7);
    inMap.set(ym, (inMap.get(ym) || 0) + Math.round(Number(p.jumlah) || 0));
  }
  for (const k of pengeluaranList) {
    const ym = k.tanggal.slice(0, 7);
    outMap.set(ym, (outMap.get(ym) || 0) + Math.round(Number(k.jumlah) || 0));
  }

  return months.map((ym) => {
    const [y, m] = ym.split('-');
    const idx = parseInt(m, 10) - 1;
    const shortYear = y ? y.slice(2) : '';
    return {
      ym,
      label: idx >= 0 && idx < 12 ? `${NAMA_BULAN_SINGKAT[idx]} '${shortYear}` : ym,
      pemasukan: inMap.get(ym) || 0,
      pengeluaran: outMap.get(ym) || 0,
    };
  });
}
