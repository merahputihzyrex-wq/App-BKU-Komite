import { formatRupiah } from './format';

interface ErrorLike {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
  status?: number;
}

/**
 * Terjemahkan error teknis dari Supabase / PostgreSQL / Auth / Storage ke Bahasa Indonesia yang ramah.
 * Menangkap khusus trigger database "Saldo ... tidak mencukupi".
 */
export function translateSupabaseError(err: unknown): string {
  if (!err) {
    return 'Terjadi kesalahan yang tidak diketahui. Silakan coba kembali.';
  }

  if (typeof err === 'string') {
    return cleanMessage(err);
  }

  const e = err as ErrorLike;
  const rawMessage = e.message || '';
  const rawDetails = e.details || '';
  const code = e.code || '';
  const combined = `${rawMessage} ${rawDetails}`.trim();

  // 1. Trigger database penolakan saldo minus ("Saldo ... tidak mencukupi")
  const saldoMatch = combined.match(/Saldo[^.;\n]*tidak mencukupi[^.;\n]*/i);
  if (saldoMatch) {
    // Rapikan format angka bila ada angka mentah di pesan trigger
    const msg = saldoMatch[0].trim();
    return formatSaldoTriggerMessage(msg);
  }

  // 2. Pelanggaran unique constraint (nomor bukti ganda pada tahun ajaran yang sama, kode kategori ganda)
  if (code === '23505' || /duplicate key|unique constraint/i.test(combined)) {
    if (/nomor_bukti/i.test(combined)) {
      return 'Nomor bukti tersebut sudah digunakan pada tahun ajaran ini. Silakan gunakan nomor bukti yang berbeda.';
    }
    if (/kode/i.test(combined)) {
      return 'Kode kategori sudah digunakan. Silakan gunakan kode kategori lain.';
    }
    return 'Data dengan identitas yang sama sudah terdaftar di sistem.';
  }

  // 3. Pelanggaran foreign key (mis. menghapus kategori yang sudah dipakai pengeluaran)
  if (code === '23503' || /foreign key constraint|still referenced/i.test(combined)) {
    if (/kategori/i.test(combined)) {
      return 'Kategori ini sudah digunakan pada transaksi pengeluaran sehingga tidak dapat dihapus. Silakan nonaktifkan kategori saja.';
    }
    return 'Data ini tidak dapat dihapus karena masih terkait dengan data lain.';
  }

  // 4. Pelanggaran check constraint (nilai negatif / format salah)
  if (code === '23514' || /check constraint/i.test(combined)) {
    return 'Nilai yang dimasukkan tidak memenuhi aturan validasi (pastikan jumlah bernilai positif).';
  }

  // 5. Hak akses RLS / Permission denied
  if (
    code === '42501' ||
    e.status === 403 ||
    /row-level security|permission denied|not authorized|insufficient_privilege/i.test(combined)
  ) {
    return 'Akses ditolak. Akun Anda tidak memiliki izin untuk menyimpan atau mengubah data ini.';
  }

  // 6. Autentikasi Supabase
  if (/invalid login credentials/i.test(combined)) {
    return 'Email atau kata sandi salah. Silakan periksa kembali.';
  }
  if (/email not confirmed/i.test(combined)) {
    return 'Alamat email akun ini belum dikonfirmasi oleh administrator.';
  }
  if (/too many requests|rate limit/i.test(combined)) {
    return 'Terlalu banyak percobaan dalam waktu singkat. Mohon tunggu beberapa saat lalu coba lagi.';
  }
  if (/jwt expired|session_not_found|refresh_token_not_found/i.test(combined)) {
    return 'Sesi masuk Anda telah berakhir. Silakan masuk kembali.';
  }

  // 7. Storage bucket
  if (/bucket not found/i.test(combined)) {
    return 'Ruang penyimpanan file (bucket) belum tersedia di Supabase. Pastikan bucket sudah dibuat oleh administrator.';
  }
  if (/payload too large|entity too large|exceeded the maximum allowed size/i.test(combined)) {
    return 'Ukuran berkas terlalu besar. Gunakan gambar berukuran maksimal 1 MB.';
  }
  if (/mime type|invalid.*type/i.test(combined)) {
    return 'Format berkas tidak didukung. Gunakan gambar berformat JPG atau PNG.';
  }

  // 8. Koneksi jaringan
  if (/failed to fetch|networkerror|network request failed|load failed/i.test(combined)) {
    return 'Gagal terhubung ke peladen database. Periksa koneksi internet Anda lalu coba kembali.';
  }

  return cleanMessage(rawMessage);
}

function formatSaldoTriggerMessage(msg: string): string {
  // Rapikan huruf awal kapital dan format angka besar ke Rupiah bila belum diformat
  let formatted = msg.charAt(0).toUpperCase() + msg.slice(1);
  formatted = formatted.replace(/\bkomite\b/gi, 'Komite').replace(/\bseragam\b/gi, 'Seragam');
  // Jika belum ada 'Rp' tapi ada angka >= 4 digit atau minus, kita biarkan pesan tetap jelas dan tambahkan titik di akhir
  if (!formatted.endsWith('.')) {
    formatted += '.';
  }
  return formatted;
}

function cleanMessage(raw: string): string {
  if (!raw) {
    return 'Terjadi kendala saat memproses permintaan Anda. Silakan coba lagi.';
  }
  if (/Saldo.*tidak mencukupi/i.test(raw)) {
    return formatSaldoTriggerMessage(raw);
  }
  // Jika pesan sudah berbahasa Indonesia (misalnya validasi aplikasi kita sendiri), tampilkan langsung
  if (
    /\b(tidak|belum|sudah|harus|wajib|gagal|akses|saldo|nomor bukti|kategori|berkas|akun)\b/i.test(
      raw
    ) &&
    !/postgres|supabase|pgrst|sqlstate|syntax error/i.test(raw)
  ) {
    return raw;
  }
  return 'Permintaan tidak dapat diproses oleh sistem. Periksa kembali isian Anda atau hubungi administrator.';
}

export function buildInsufficientBalanceMessage(
  sumber: 'komite' | 'seragam',
  available: number
): string {
  const nama = sumber === 'komite' ? 'Komite' : 'Seragam';
  return `Saldo ${nama} tidak mencukupi. Sisa saldo ${nama} yang tersedia saat ini adalah ${formatRupiah(
    Math.max(0, available)
  )}.`;
}
