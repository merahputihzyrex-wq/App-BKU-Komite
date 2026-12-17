import { SupabaseClient } from '@supabase/supabase-js';
import {
  Anggaran,
  Kategori,
  LogAktivitas,
  Pemasukan,
  Pengaturan,
  Pengeluaran,
  SaldoAwal,
  SumberDana,
  UserRole,
} from './types';
import { parseTahunAjaran } from './ledger';

export const DEFAULT_PENGATURAN: Pengaturan = {
  id: 1,
  nama_sekolah: "SMK Ma'arif 1 Sendang Agung",
  nama_organisasi: 'Komite Sekolah',
  nama_ketua_komite: '',
  nama_bendahara: '',
  nama_kepala_sekolah: '',
  nip_kepala_sekolah: '',
  tahun_ajaran_aktif: '2026/2027',
  logo_url: null,
};

export async function fetchUserRole(
  supabase: SupabaseClient,
  userId: string
): Promise<UserRole | null> {
  const { data, error } = await supabase
    .from('user_roles')
    .select('user_id, role')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data || (data.role !== 'admin' && data.role !== 'viewer')) {
    return null;
  }
  return data.role as UserRole;
}

export async function fetchPengaturan(supabase: SupabaseClient): Promise<Pengaturan> {
  const { data, error } = await supabase
    .from('pengaturan')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) throw error;
  if (!data) return { ...DEFAULT_PENGATURAN };

  return {
    id: 1,
    nama_sekolah: data.nama_sekolah || DEFAULT_PENGATURAN.nama_sekolah,
    nama_organisasi: data.nama_organisasi || DEFAULT_PENGATURAN.nama_organisasi,
    nama_ketua_komite: data.nama_ketua_komite || '',
    nama_bendahara: data.nama_bendahara || '',
    nama_kepala_sekolah: data.nama_kepala_sekolah || '',
    nip_kepala_sekolah: data.nip_kepala_sekolah || '',
    tahun_ajaran_aktif: data.tahun_ajaran_aktif || DEFAULT_PENGATURAN.tahun_ajaran_aktif,
    logo_url: data.logo_url || null,
  };
}

export async function fetchTahunAjaranTersedia(
  supabase: SupabaseClient,
  tahunAktif: string
): Promise<string[]> {
  const years = new Set<string>([tahunAktif]);
  const [y1, y2] = parseTahunAjaran(tahunAktif);
  years.add(`${y1 - 1}/${y2 - 1}`);
  years.add(`${y1 + 1}/${y2 + 1}`);

  const [sRes, inRes, outRes] = await Promise.all([
    supabase.from('saldo_awal').select('tahun_ajaran'),
    supabase.from('pemasukan').select('tahun_ajaran'),
    supabase.from('pengeluaran').select('tahun_ajaran'),
  ]);

  for (const row of sRes.data || []) {
    if (row.tahun_ajaran) years.add(row.tahun_ajaran);
  }
  for (const row of inRes.data || []) {
    if (row.tahun_ajaran) years.add(row.tahun_ajaran);
  }
  for (const row of outRes.data || []) {
    if (row.tahun_ajaran) years.add(row.tahun_ajaran);
  }

  return Array.from(years).sort().reverse();
}

export async function fetchDataTahunAjaran(supabase: SupabaseClient, tahunAjaran: string) {
  const [katRes, saldoRes, angRes, inRes, outRes] = await Promise.all([
    supabase.from('kategori').select('*').order('kode', { ascending: true }),
    supabase.from('saldo_awal').select('*').eq('tahun_ajaran', tahunAjaran),
    supabase.from('anggaran').select('*').eq('tahun_ajaran', tahunAjaran),
    supabase
      .from('pemasukan')
      .select('*')
      .eq('tahun_ajaran', tahunAjaran)
      .order('tanggal', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('pengeluaran')
      .select('*')
      .eq('tahun_ajaran', tahunAjaran)
      .order('tanggal', { ascending: false })
      .order('created_at', { ascending: false }),
  ]);

  if (katRes.error) throw katRes.error;
  if (saldoRes.error) throw saldoRes.error;
  if (angRes.error) throw angRes.error;
  if (inRes.error) throw inRes.error;
  if (outRes.error) throw outRes.error;

  // Hitung kategori mana saja yang pernah dipakai di seluruh tahun ajaran agar proteksi hapus kategori akurat
  const { data: usedKatRows } = await supabase.from('pengeluaran').select('kategori_id');
  const usedKategoriIds = new Set<string>(
    (usedKatRows || []).map((r) => String(r.kategori_id))
  );

  return {
    kategoriList: (katRes.data || []) as Kategori[],
    saldoAwalList: (saldoRes.data || []) as SaldoAwal[],
    anggaranList: (angRes.data || []) as Anggaran[],
    pemasukanList: (inRes.data || []) as Pemasukan[],
    pengeluaranList: (outRes.data || []) as Pengeluaran[],
    usedKategoriIds,
  };
}

function assertAdmin(role: UserRole | null) {
  if (role !== 'admin') {
    throw new Error(
      'Akses ditolak. Hanya pengguna dengan peran Admin yang dapat menyimpan atau mengubah data.'
    );
  }
}

export async function savePengaturan(
  supabase: SupabaseClient,
  role: UserRole | null,
  payload: Omit<Pengaturan, 'id'>
): Promise<void> {
  assertAdmin(role);
  const { error } = await supabase
    .from('pengaturan')
    .upsert({ id: 1, ...payload }, { onConflict: 'id' });
  if (error) throw error;
}

export async function saveSaldoAwal(
  supabase: SupabaseClient,
  role: UserRole | null,
  tahunAjaran: string,
  komiteJumlah: number,
  seragamJumlah: number
): Promise<void> {
  assertAdmin(role);
  const rows: SaldoAwal[] = [
    { tahun_ajaran: tahunAjaran, sumber: 'komite', jumlah: Math.max(0, Math.round(komiteJumlah)) },
    {
      tahun_ajaran: tahunAjaran,
      sumber: 'seragam',
      jumlah: Math.max(0, Math.round(seragamJumlah)),
    },
  ];
  const { error } = await supabase
    .from('saldo_awal')
    .upsert(rows, { onConflict: 'tahun_ajaran,sumber' });
  if (error) throw error;
}

export async function saveKategori(
  supabase: SupabaseClient,
  role: UserRole | null,
  payload: { kode: string; nama: string; aktif: boolean },
  editId?: number | string
): Promise<void> {
  assertAdmin(role);
  if (editId !== undefined) {
    const { error } = await supabase.from('kategori').update(payload).eq('id', editId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('kategori').insert(payload);
    if (error) throw error;
  }
}

export async function deleteKategori(
  supabase: SupabaseClient,
  role: UserRole | null,
  id: number | string
): Promise<void> {
  assertAdmin(role);
  const { count, error: checkErr } = await supabase
    .from('pengeluaran')
    .select('id', { count: 'exact', head: true })
    .eq('kategori_id', id);

  if (checkErr) throw checkErr;
  if ((count || 0) > 0) {
    throw new Error(
      'Kategori ini sudah digunakan pada pengeluaran sehingga tidak boleh dihapus. Gunakan fitur Nonaktifkan.'
    );
  }

  const { error } = await supabase.from('kategori').delete().eq('id', id);
  if (error) throw error;
}

export async function saveAnggaranTahun(
  supabase: SupabaseClient,
  role: UserRole | null,
  tahunAjaran: string,
  items: { kategori_id: number | string; jumlah: number }[]
): Promise<void> {
  assertAdmin(role);
  const rows = items.map((it) => ({
    tahun_ajaran: tahunAjaran,
    kategori_id: it.kategori_id,
    jumlah: Math.max(0, Math.round(it.jumlah)),
  }));
  if (rows.length === 0) return;
  const { error } = await supabase
    .from('anggaran')
    .upsert(rows, { onConflict: 'tahun_ajaran,kategori_id' });
  if (error) throw error;
}

export async function savePemasukan(
  supabase: SupabaseClient,
  role: UserRole | null,
  payload: {
    tahun_ajaran: string;
    tanggal: string;
    nomor_bukti: string;
    sumber: SumberDana;
    jumlah: number;
    keterangan: string | null;
  },
  editId?: number | string
): Promise<void> {
  assertAdmin(role);
  const cleanPayload = {
    ...payload,
    nomor_bukti: payload.nomor_bukti.trim(),
    jumlah: Math.round(payload.jumlah),
    keterangan: payload.keterangan?.trim() || null,
  };

  if (editId !== undefined) {
    const { error } = await supabase.from('pemasukan').update(cleanPayload).eq('id', editId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('pemasukan').insert(cleanPayload);
    if (error) throw error;
  }
}

export async function deletePemasukan(
  supabase: SupabaseClient,
  role: UserRole | null,
  id: number | string
): Promise<void> {
  assertAdmin(role);
  const { error } = await supabase.from('pemasukan').delete().eq('id', id);
  if (error) throw error;
}

export async function savePengeluaran(
  supabase: SupabaseClient,
  role: UserRole | null,
  payload: {
    tahun_ajaran: string;
    tanggal: string;
    nomor_bukti: string;
    sumber: SumberDana;
    kategori_id: number | string;
    uraian: string;
    penerima: string | null;
    jumlah: number;
    metode: 'tunai' | 'transfer';
    bukti_url: string | null;
    catatan: string | null;
  },
  editId?: number | string
): Promise<void> {
  assertAdmin(role);
  const cleanPayload = {
    ...payload,
    nomor_bukti: payload.nomor_bukti.trim(),
    uraian: payload.uraian.trim(),
    penerima: payload.penerima?.trim() || null,
    jumlah: Math.round(payload.jumlah),
    catatan: payload.catatan?.trim() || null,
  };

  if (editId !== undefined) {
    const { error } = await supabase.from('pengeluaran').update(cleanPayload).eq('id', editId);
    if (error) throw error;
  } else {
    const { error } = await supabase.from('pengeluaran').insert(cleanPayload);
    if (error) throw error;
  }
}

export async function deletePengeluaran(
  supabase: SupabaseClient,
  role: UserRole | null,
  row: Pengeluaran
): Promise<void> {
  assertAdmin(role);
  const { error } = await supabase.from('pengeluaran').delete().eq('id', row.id);
  if (error) throw error;

  // Bersihkan foto bukti di storage jika ada (best-effort)
  if (row.bukti_url && !row.bukti_url.startsWith('http')) {
    await supabase.storage.from('bukti').remove([row.bukti_url]);
  }
}

export async function uploadBuktiFile(
  supabase: SupabaseClient,
  role: UserRole | null,
  tahunAjaran: string,
  blob: Blob,
  ext: 'jpg' | 'png',
  mimeType: string
): Promise<string> {
  assertAdmin(role);
  const safeTa = tahunAjaran.replace(/[^a-zA-Z0-9]/g, '-');
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const filePath = `${safeTa}/bukti-${Date.now()}-${randomSuffix}.${ext}`;

  const { error } = await supabase.storage.from('bukti').upload(filePath, blob, {
    contentType: mimeType,
    upsert: false,
  });
  if (error) throw error;
  return filePath;
}

export async function getBuktiSignedUrl(
  supabase: SupabaseClient,
  pathOrUrl: string
): Promise<string> {
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl;
  }
  const { data, error } = await supabase.storage.from('bukti').createSignedUrl(pathOrUrl, 3600);
  if (error) throw error;
  return data.signedUrl;
}

export async function uploadLogoFile(
  supabase: SupabaseClient,
  role: UserRole | null,
  blob: Blob,
  ext: 'jpg' | 'png',
  mimeType: string,
  fallbackDataUrl?: string
): Promise<string> {
  assertAdmin(role);
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const filePath = `sekolah/logo-${Date.now()}-${randomSuffix}.${ext}`;

  // 1. Coba unggah ke bucket "logo" dengan upsert: false (tidak membutuhkan policy UPDATE)
  let { error } = await supabase.storage.from('logo').upload(filePath, blob, {
    contentType: mimeType,
    upsert: false,
  });

  // Jika bucket "logo" belum dibuat dan key memiliki izin, buat lalu coba ulang
  if (error && /bucket not found/i.test(error.message || '')) {
    await supabase.storage.createBucket('logo', { public: false });
    const retry = await supabase.storage.from('logo').upload(filePath, blob, {
      contentType: mimeType,
      upsert: false,
    });
    error = retry.error;
  }

  if (!error) {
    return filePath;
  }

  // 2. Fallback ke bucket "bukti" (yang sudah memiliki RLS policy admin write & authenticated read)
  const buktiLogoPath = `logo/logo-${Date.now()}-${randomSuffix}.${ext}`;
  const buktiUpload = await supabase.storage.from('bukti').upload(buktiLogoPath, blob, {
    contentType: mimeType,
    upsert: false,
  });

  if (!buktiUpload.error) {
    return `bukti::${buktiLogoPath}`;
  }

  // 3. Fallback akhir: simpan Data URL terkompresi langsung pada kolom pengaturan.logo_url
  if (fallbackDataUrl) {
    return fallbackDataUrl;
  }

  throw error;
}

export async function getLogoSignedUrl(
  supabase: SupabaseClient,
  pathOrUrl: string | null
): Promise<string | null> {
  if (!pathOrUrl) return null;
  if (
    pathOrUrl.startsWith('data:') ||
    pathOrUrl.startsWith('http://') ||
    pathOrUrl.startsWith('https://')
  ) {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith('bukti::')) {
    const cleanPath = pathOrUrl.slice('bukti::'.length);
    const { data, error } = await supabase.storage.from('bukti').createSignedUrl(cleanPath, 3600);
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  }
  const { data, error } = await supabase.storage.from('logo').createSignedUrl(pathOrUrl, 3600);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function fetchLogAktivitas(
  supabase: SupabaseClient,
  role: UserRole | null
): Promise<LogAktivitas[]> {
  assertAdmin(role);
  const { data, error } = await supabase
    .from('log_aktivitas')
    .select('*')
    .order('waktu', { ascending: false })
    .limit(300);

  if (error) throw error;
  return (data || []) as LogAktivitas[];
}

/**
 * Isi Data Contoh (berawalan CTH-) untuk tahun ajaran terpilih:
 * - Saldo awal (jika belum ada / 0)
 * - 2 pemasukan Komite + 2 pemasukan Seragam
 * - 15 pengeluaran tersebar di kedua sumber dana & kategori aktif
 * Total pemasukan CTH jauh lebih besar dari pengeluaran CTH sehingga aman saat ditambah maupun dihapus.
 */
export async function isiDataContoh(
  supabase: SupabaseClient,
  role: UserRole | null,
  tahunAjaran: string,
  kategoriList: Kategori[]
): Promise<{ pemasukanCount: number; pengeluaranCount: number }> {
  assertAdmin(role);

  const activeKats = kategoriList.filter((k) => k.aktif);
  if (activeKats.length === 0) {
    throw new Error('Tidak ada kategori aktif. Aktifkan minimal satu kategori terlebih dahulu.');
  }

  const { count: existingIn } = await supabase
    .from('pemasukan')
    .select('id', { count: 'exact', head: true })
    .eq('tahun_ajaran', tahunAjaran)
    .ilike('nomor_bukti', 'CTH-%');

  const { count: existingOut } = await supabase
    .from('pengeluaran')
    .select('id', { count: 'exact', head: true })
    .eq('tahun_ajaran', tahunAjaran)
    .ilike('nomor_bukti', 'CTH-%');

  if ((existingIn || 0) > 0 || (existingOut || 0) > 0) {
    throw new Error(
      'Data contoh (CTH-) sudah ada pada tahun ajaran ini. Hapus data contoh terlebih dahulu sebelum mengisi ulang.'
    );
  }

  const [y1, y2] = parseTahunAjaran(tahunAjaran);

  // Pastikan saldo awal tersedia (jika belum ada baris saldo_awal, isi saldo awal contoh)
  const { data: currentSaldo } = await supabase
    .from('saldo_awal')
    .select('*')
    .eq('tahun_ajaran', tahunAjaran);

  const curKomite = Number(currentSaldo?.find((s) => s.sumber === 'komite')?.jumlah ?? 0);
  const curSeragam = Number(currentSaldo?.find((s) => s.sumber === 'seragam')?.jumlah ?? 0);

  await supabase.from('saldo_awal').upsert(
    [
      {
        tahun_ajaran: tahunAjaran,
        sumber: 'komite' as SumberDana,
        jumlah: curKomite > 0 ? curKomite : 2_500_000,
      },
      {
        tahun_ajaran: tahunAjaran,
        sumber: 'seragam' as SumberDana,
        jumlah: curSeragam > 0 ? curSeragam : 1_500_000,
      },
    ],
    { onConflict: 'tahun_ajaran,sumber' }
  );

  // Pastikan ada anggaran contoh jika anggaran tahun ajaran ini masih kosong semua
  const { count: angCount } = await supabase
    .from('anggaran')
    .select('kategori_id', { count: 'exact', head: true })
    .eq('tahun_ajaran', tahunAjaran);

  if ((angCount || 0) === 0) {
    const sampleBudgets = activeKats.map((k, idx) => ({
      tahun_ajaran: tahunAjaran,
      kategori_id: k.id,
      jumlah: (idx + 3) * 1_500_000,
    }));
    await supabase
      .from('anggaran')
      .upsert(sampleBudgets, { onConflict: 'tahun_ajaran,kategori_id' });
  }

  // 2 Pemasukan Komite (Total Rp 26.000.000) & 2 Pemasukan Seragam (Total Rp 19.000.000)
  const pemasukanSamples = [
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-07-15`,
      nomor_bukti: `CTH-BKM-001/VII/${y1}`,
      sumber: 'komite' as SumberDana,
      jumlah: 15_000_000,
      keterangan: 'Setoran sumbangan komite tahap 1 semester ganjil',
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-07-18`,
      nomor_bukti: `CTH-BKM-002/VII/${y1}`,
      sumber: 'seragam' as SumberDana,
      jumlah: 11_500_000,
      keterangan: 'Penerimaan dana pengadaan seragam siswa baru tahap 1',
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-10-05`,
      nomor_bukti: `CTH-BKM-003/X/${y1}`,
      sumber: 'komite' as SumberDana,
      jumlah: 11_000_000,
      keterangan: 'Setoran sumbangan komite tahap 2 semester ganjil',
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-10-12`,
      nomor_bukti: `CTH-BKM-004/X/${y1}`,
      sumber: 'seragam' as SumberDana,
      jumlah: 7_500_000,
      keterangan: 'Pelunasan dana pengadaan seragam praktik dan olahraga',
    },
  ];

  const { error: inErr } = await supabase.from('pemasukan').insert(pemasukanSamples);
  if (inErr) throw inErr;

  const pickKat = (idx: number) => activeKats[idx % activeKats.length].id;

  // 15 Pengeluaran (Komite total Rp 14.350.000 <= 26.000.000; Seragam total Rp 12.150.000 <= 19.000.000)
  const pengeluaranSamples = [
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-07-22`,
      nomor_bukti: `CTH-BKK-001/VII/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(0),
      uraian: 'Konsumsi dan perlengkapan rapat pleno komite awal tahun ajaran',
      penerima: 'UD Berkah Mandiri',
      jumlah: 1_250_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: 'Rapat pleno pengurus komite dan wali murid',
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-07-28`,
      nomor_bukti: `CTH-BKK-002/VII/${y1}`,
      sumber: 'seragam' as SumberDana,
      kategori_id: pickKat(1),
      uraian: 'Pembayaran uang muka kain seragam identitas Ma’arif',
      penerima: 'CV Konveksi Nusantara',
      jumlah: 4_500_000,
      metode: 'transfer' as const,
      bukti_url: null,
      catatan: 'Transfer rekening BRI CV Konveksi Nusantara',
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-08-10`,
      nomor_bukti: `CTH-BKK-003/VIII/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(2),
      uraian: 'Bantuan transport pembina ekstrakurikuler pramuka dan hadroh',
      penerima: 'Koordinator Ekstrakurikuler',
      jumlah: 1_500_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-08-19`,
      nomor_bukti: `CTH-BKK-004/VIII/${y1}`,
      sumber: 'seragam' as SumberDana,
      kategori_id: pickKat(1),
      uraian: 'Pengadaan kaos olahraga dan atribut bordir badge sekolah',
      penerima: 'Mitra Sport Lampung',
      jumlah: 3_200_000,
      metode: 'transfer' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-09-04`,
      nomor_bukti: `CTH-BKK-005/IX/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(3),
      uraian: 'Perbaikan instalasi kipas angin dan penerangan ruang kelas',
      penerima: 'Toko Listrik Sinar Terang',
      jumlah: 1_850_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: '6 unit ruang belajar gedung timur',
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-09-16`,
      nomor_bukti: `CTH-BKK-006/IX/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(4),
      uraian: 'Pengadaan ATK sekretariat komite dan cetak kuitansi BKM/BKK',
      penerima: 'Percetakan Fajar Sendang Agung',
      jumlah: 650_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-10-14`,
      nomor_bukti: `CTH-BKK-007/X/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(5),
      uraian: 'Insentif tambahan tenaga kependidikan non-ASN triwulan I',
      penerima: 'Bendahara GTT/PTT',
      jumlah: 2_800_000,
      metode: 'transfer' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-10-22`,
      nomor_bukti: `CTH-BKK-008/X/${y1}`,
      sumber: 'seragam' as SumberDana,
      kategori_id: pickKat(1),
      uraian: 'Pelunasan wearpack praktik bengkel dan laboratorium kejuruan',
      penerima: 'CV Konveksi Nusantara',
      jumlah: 2_950_000,
      metode: 'transfer' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-11-05`,
      nomor_bukti: `CTH-BKK-009/XI/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(6),
      uraian: 'Dukungan biaya kontingen lomba kompetensi siswa tingkat kabupaten',
      penerima: 'Wakasek Kesiswaan',
      jumlah: 1_750_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-11-18`,
      nomor_bukti: `CTH-BKK-010/XI/${y1}`,
      sumber: 'seragam' as SumberDana,
      kategori_id: pickKat(1),
      uraian: 'Pengadaan jas almamater dan topi upacara siswa',
      penerima: ' Rumah Jahit Amanah',
      jumlah: 1_500_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-12-02`,
      nomor_bukti: `CTH-BKK-011/XII/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(3),
      uraian: 'Pengecatan pagar depan dan perawatan taman lingkungan sekolah',
      penerima: 'TB Makmur Jaya',
      jumlah: 1_450_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y1}-12-12`,
      nomor_bukti: `CTH-BKK-012/XII/${y1}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(0),
      uraian: 'Rapat evaluasi program komite akhir semester ganjil',
      penerima: 'Sekretaris Komite',
      jumlah: 850_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y2}-01-14`,
      nomor_bukti: `CTH-BKK-013/I/${y2}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(2),
      uraian: 'Pembelian perlengkapan latihan voli dan futsal ekstrakurikuler',
      penerima: 'Toko Olahraga Juara',
      jumlah: 950_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y2}-02-09`,
      nomor_bukti: `CTH-BKK-014/II/${y2}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(4),
      uraian: 'Penggandaan berkas pelaporan komite dan penjilidan arsip kas',
      penerima: 'Percetakan Fajar Sendang Agung',
      jumlah: 400_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
    {
      tahun_ajaran: tahunAjaran,
      tanggal: `${y2}-03-06`,
      nomor_bukti: `CTH-BKK-015/III/${y2}`,
      sumber: 'komite' as SumberDana,
      kategori_id: pickKat(6),
      uraian: 'Kegiatan peringatan hari besar keagamaan dan santunan siswa yatim',
      penerima: 'Panitia PHBI Sekolah',
      jumlah: 900_000,
      metode: 'tunai' as const,
      bukti_url: null,
      catatan: null,
    },
  ];

  const { error: outErr } = await supabase.from('pengeluaran').insert(pengeluaranSamples);
  if (outErr) throw outErr;

  return {
    pemasukanCount: pemasukanSamples.length,
    pengeluaranCount: pengeluaranSamples.length,
  };
}

/**
 * Hapus Data Contoh: hapus pengeluaran berawalan CTH- terlebih dahulu, lalu pemasukan berawalan CTH-.
 */
export async function hapusDataContoh(
  supabase: SupabaseClient,
  role: UserRole | null,
  tahunAjaran: string
): Promise<void> {
  assertAdmin(role);

  // 1. Hapus pengeluaran CTH- dahulu agar saldo tidak pernah menjadi minus
  const { error: outErr } = await supabase
    .from('pengeluaran')
    .delete()
    .eq('tahun_ajaran', tahunAjaran)
    .ilike('nomor_bukti', 'CTH-%');
  if (outErr) throw outErr;

  // 2. Baru hapus pemasukan CTH-
  const { error: inErr } = await supabase
    .from('pemasukan')
    .delete()
    .eq('tahun_ajaran', tahunAjaran)
    .ilike('nomor_bukti', 'CTH-%');
  if (inErr) throw inErr;
}

/**
 * Ekspor seluruh tabel utama ke satu objek JSON untuk diunduh sebagai backup
 */
export async function exportFullBackup(supabase: SupabaseClient, role: UserRole | null) {
  assertAdmin(role);

  const [kategori, anggaran, pemasukan, pengeluaran, saldo_awal, pengaturan] = await Promise.all([
    supabase.from('kategori').select('*').order('kode', { ascending: true }),
    supabase.from('anggaran').select('*').order('tahun_ajaran', { ascending: true }),
    supabase.from('pemasukan').select('*').order('tanggal', { ascending: true }),
    supabase.from('pengeluaran').select('*').order('tanggal', { ascending: true }),
    supabase.from('saldo_awal').select('*').order('tahun_ajaran', { ascending: true }),
    supabase.from('pengaturan').select('*'),
  ]);

  if (kategori.error) throw kategori.error;
  if (anggaran.error) throw anggaran.error;
  if (pemasukan.error) throw pemasukan.error;
  if (pengeluaran.error) throw pengeluaran.error;
  if (saldo_awal.error) throw saldo_awal.error;
  if (pengaturan.error) throw pengaturan.error;

  return {
    aplikasi: 'BKU Komite - SMK Ma’arif 1 Sendang Agung',
    waktu_ekspor: new Date().toISOString(),
    data: {
      pengaturan: pengaturan.data || [],
      saldo_awal: saldo_awal.data || [],
      kategori: kategori.data || [],
      anggaran: anggaran.data || [],
      pemasukan: pemasukan.data || [],
      pengeluaran: pengeluaran.data || [],
    },
  };
}
