export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const NAMA_BULAN_SINGKAT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

/**
 * Format angka bulat ke Rupiah Indonesia tanpa desimal, contoh: "Rp 1.250.000"
 */
export function formatRupiah(value: number | null | undefined): string {
  const num = Math.round(Number(value) || 0);
  const absStr = Math.abs(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return num < 0 ? `-Rp ${absStr}` : `Rp ${absStr}`;
}

/**
 * Format angka ribuan tanpa awalan Rp untuk input form, contoh: "1.250.000"
 */
export function formatRibuan(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '';
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  if (Number.isNaN(num)) return '';
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Ubah string input berformat ribuan menjadi bilangan bulat
 */
export function parseRibuan(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  const parsed = parseInt(digits, 10);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Format tanggal ISO (YYYY-MM-DD) menjadi format Indonesia, contoh: "17 Desember 2026"
 */
export function formatTanggalIndonesia(dateStr: string | null | undefined): string {
  if (!dateStr) return '-';
  const clean = dateStr.slice(0, 10);
  const parts = clean.split('-');
  if (parts.length === 3) {
    const year = parseInt(parts[0], 10);
    const monthIdx = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    if (!Number.isNaN(year) && monthIdx >= 0 && monthIdx < 12 && !Number.isNaN(day)) {
      return `${day} ${NAMA_BULAN[monthIdx]} ${year}`;
    }
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

/**
 * Format timestamp ISO menjadi tanggal & jam Indonesia, contoh: "17 Desember 2026, 14:05"
 */
export function formatWaktuIndonesia(isoStr: string | null | undefined): string {
  if (!isoStr) return '-';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  const tgl = `${d.getDate()} ${NAMA_BULAN[d.getMonth()]} ${d.getFullYear()}`;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${tgl}, ${hh}:${mm}`;
}

/**
 * Format YYYY-MM menjadi "Desember 2026"
 */
export function formatBulanTahun(ym: string): string {
  const [y, m] = ym.split('-');
  const mIdx = parseInt(m, 10) - 1;
  if (y && mIdx >= 0 && mIdx < 12) {
    return `${NAMA_BULAN[mIdx]} ${y}`;
  }
  return ym;
}

/**
 * Tanggal hari ini dalam format YYYY-MM-DD sesuai zona waktu lokal browser
 */
export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const SATUAN = [
  '',
  'satu',
  'dua',
  'tiga',
  'empat',
  'lima',
  'enam',
  'tujuh',
  'delapan',
  'sembilan',
  'sepuluh',
  'sebelas',
];

function terbilangInt(n: number): string {
  if (n < 12) {
    return SATUAN[n];
  }
  if (n < 20) {
    return `${terbilangInt(n - 10)} belas`;
  }
  if (n < 100) {
    const puluh = Math.floor(n / 10);
    const sisa = n % 10;
    return `${terbilangInt(puluh)} puluh${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (n < 200) {
    const sisa = n - 100;
    return `seratus${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (n < 1000) {
    const ratus = Math.floor(n / 100);
    const sisa = n % 100;
    return `${terbilangInt(ratus)} ratus${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (n < 2000) {
    const sisa = n - 1000;
    return `seribu${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (n < 1_000_000) {
    const ribu = Math.floor(n / 1000);
    const sisa = n % 1000;
    return `${terbilangInt(ribu)} ribu${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (n < 1_000_000_000) {
    const juta = Math.floor(n / 1_000_000);
    const sisa = n % 1_000_000;
    return `${terbilangInt(juta)} juta${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  if (n < 1_000_000_000_000) {
    const miliar = Math.floor(n / 1_000_000_000);
    const sisa = n % 1_000_000_000;
    return `${terbilangInt(miliar)} miliar${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
  }
  const triliun = Math.floor(n / 1_000_000_000_000);
  const sisa = n % 1_000_000_000_000;
  return `${terbilangInt(triliun)} triliun${sisa > 0 ? ` ${terbilangInt(sisa)}` : ''}`;
}

/**
 * Konversi angka Rupiah ke kalimat terbilang Bahasa Indonesia
 * Contoh: 1250000 -> "satu juta dua ratus lima puluh ribu rupiah"
 */
export function terbilangRupiah(amount: number): string {
  const bulat = Math.round(Number(amount) || 0);
  if (bulat === 0) return 'nol rupiah';
  const negatif = bulat < 0;
  const teks = terbilangInt(Math.abs(bulat)).replace(/\s+/g, ' ').trim();
  return `${negatif ? 'minus ' : ''}${teks} rupiah`;
}

export function labelSumberDana(sumber: 'komite' | 'seragam'): string {
  return sumber === 'komite' ? 'Komite' : 'Seragam';
}
