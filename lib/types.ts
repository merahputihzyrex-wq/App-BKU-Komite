export type SumberDana = 'komite' | 'seragam';
export type UserRole = 'admin' | 'viewer';
export type MetodePembayaran = 'tunai' | 'transfer';

export type MenuKey =
  | 'dashboard'
  | 'pemasukan'
  | 'pengeluaran'
  | 'bku'
  | 'lpj'
  | 'kategori_anggaran'
  | 'pengaturan'
  | 'log_aktivitas';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export interface UserRoleRow {
  user_id: string;
  role: UserRole;
}

export interface Pengaturan {
  id: number;
  nama_sekolah: string;
  nama_organisasi: string;
  nama_ketua_komite: string;
  nama_bendahara: string;
  nama_kepala_sekolah: string;
  nip_kepala_sekolah: string;
  tahun_ajaran_aktif: string;
  logo_url: string | null;
}

export interface SaldoAwal {
  tahun_ajaran: string;
  sumber: SumberDana;
  jumlah: number;
}

export interface Kategori {
  id: number | string;
  kode: string;
  nama: string;
  aktif: boolean;
}

export interface Anggaran {
  tahun_ajaran: string;
  kategori_id: number | string;
  jumlah: number;
}

export interface Pemasukan {
  id: number | string;
  tahun_ajaran: string;
  tanggal: string;
  nomor_bukti: string;
  sumber: SumberDana;
  jumlah: number;
  keterangan: string | null;
  created_at?: string;
}

export interface Pengeluaran {
  id: number | string;
  tahun_ajaran: string;
  tanggal: string;
  nomor_bukti: string;
  sumber: SumberDana;
  kategori_id: number | string;
  uraian: string;
  penerima: string | null;
  jumlah: number;
  metode: MetodePembayaran;
  bukti_url: string | null;
  catatan: string | null;
  created_at?: string;
}

export interface LogAktivitas {
  id: number | string;
  waktu: string;
  user_id: string | null;
  tabel: string;
  aksi: string;
  data_lama: Record<string, unknown> | null;
  data_baru: Record<string, unknown> | null;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

export type PeriodeMode = 'penuh' | 'bulanan' | 'semester' | 'rentang';

export interface PeriodeFilter {
  mode: PeriodeMode;
  bulanTahun?: string; // 'YYYY-MM'
  semester?: 'ganjil' | 'genap';
  tanggalMulai?: string; // 'YYYY-MM-DD'
  tanggalSelesai?: string; // 'YYYY-MM-DD'
}

export interface BkuRow {
  no: number;
  id: string;
  jenis: 'pemasukan' | 'pengeluaran';
  tanggal: string;
  nomor_bukti: string;
  uraian: string;
  sumber: SumberDana;
  penerimaan: number;
  pengeluaran: number;
  saldoKomite: number;
  saldoSeragam: number;
  saldoTotal: number;
}

export interface BkuResult {
  labelPeriode: string;
  saldoAwalKomite: number;
  saldoAwalSeragam: number;
  saldoAwalTotal: number;
  rows: BkuRow[];
  totalPenerimaanKomite: number;
  totalPenerimaanSeragam: number;
  totalPenerimaan: number;
  totalPengeluaranKomite: number;
  totalPengeluaranSeragam: number;
  totalPengeluaran: number;
  saldoAkhirKomite: number;
  saldoAkhirSeragam: number;
  saldoAkhirTotal: number;
  inPeriodPemasukan: Pemasukan[];
  inPeriodPengeluaran: Pengeluaran[];
}

export interface RekapKategoriItem {
  kategori: Kategori;
  anggaran: number;
  realisasiKomite: number;
  realisasiSeragam: number;
  realisasiTotal: number;
  sisa: number;
  persentase: number;
  status: 'aman' | 'hampir_habis' | 'melebihi';
}
