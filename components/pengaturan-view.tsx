'use client';

import React, { useState } from 'react';
import {
  DatabaseBackup,
  Download,
  Loader2,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  Kategori,
  Pemasukan,
  Pengaturan,
  Pengeluaran,
  SaldoAwal,
  UserRole,
} from '@/lib/types';
import {
  exportFullBackup,
  hapusDataContoh,
  isiDataContoh,
  savePengaturan,
  saveSaldoAwal,
  uploadLogoFile,
} from '@/lib/services';
import { prepareLogoImage } from '@/lib/image-compress';
import { buildInsufficientBalanceMessage, translateSupabaseError } from '@/lib/errors';
import { formatRupiah, getTodayIso } from '@/lib/format';
import { hitungRingkasanSaldo } from '@/lib/ledger';
import { ConfirmDialog, RupiahInput } from './ui-primitives';

export function PengaturanView({
  supabase,
  role,
  pengaturan,
  logoSignedUrl,
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  saldoAwalList,
  kategoriList,
  pemasukanList,
  pengeluaranList,
  onAllReload,
  onNotify,
}: {
  supabase: SupabaseClient;
  role: UserRole;
  pengaturan: Pengaturan;
  logoSignedUrl: string | null;
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  saldoAwalList: SaldoAwal[];
  kategoriList: Kategori[];
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  onAllReload: (preferredTahunAjaran?: string) => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}) {
  // Form Identitas Sekolah
  const [namaSekolah, setNamaSekolah] = useState(pengaturan.nama_sekolah);
  const [namaOrganisasi, setNamaOrganisasi] = useState(pengaturan.nama_organisasi);
  const [namaKetua, setNamaKetua] = useState(pengaturan.nama_ketua_komite);
  const [namaBendahara, setNamaBendahara] = useState(pengaturan.nama_bendahara);
  const [namaKepsek, setNamaKepsek] = useState(pengaturan.nama_kepala_sekolah);
  const [nipKepsek, setNipKepsek] = useState(pengaturan.nip_kepala_sekolah);
  const [tahunAktif, setTahunAktif] = useState(pengaturan.tahun_ajaran_aktif);
  const [logoPath, setLogoPath] = useState<string | null>(pengaturan.logo_url);
  const [localLogoPreview, setLocalLogoPreview] = useState<string | null>(logoSignedUrl);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [savingIdentitas, setSavingIdentitas] = useState(false);

  // Form Saldo Awal per Tahun Ajaran
  const [saldoKomite, setSaldoKomite] = useState<number>(() => {
    const k = saldoAwalList.find((s) => s.sumber === 'komite')?.jumlah ?? 0;
    return Math.max(0, Math.round(Number(k) || 0));
  });
  const [saldoSeragam, setSaldoSeragam] = useState<number>(() => {
    const s = saldoAwalList.find((x) => x.sumber === 'seragam')?.jumlah ?? 0;
    return Math.max(0, Math.round(Number(s) || 0));
  });
  const [customTaInput, setCustomTaInput] = useState('');
  const [saldoErrors, setSaldoErrors] = useState<Record<string, string>>({});
  const [savingSaldo, setSavingSaldo] = useState(false);

  // State Data Contoh & Backup
  const [seeding, setSeeding] = useState(false);
  const [confirmClearSample, setConfirmClearSample] = useState(false);
  const [clearingSample, setClearingSample] = useState(false);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    try {
      const prepared = await prepareLogoImage(file);
      const savedPath = await uploadLogoFile(
        supabase,
        role,
        prepared.blob,
        prepared.ext,
        prepared.mimeType,
        prepared.dataUrl
      );
      setLogoPath(savedPath);
      setLocalLogoPreview(prepared.dataUrl);

      const safeTahunAktif = /^\d{4}\/\d{4}$/.test(tahunAktif.trim())
        ? tahunAktif.trim()
        : pengaturan.tahun_ajaran_aktif;

      await savePengaturan(supabase, role, {
        nama_sekolah: namaSekolah.trim() || pengaturan.nama_sekolah,
        nama_organisasi: namaOrganisasi.trim() || pengaturan.nama_organisasi,
        nama_ketua_komite: namaKetua.trim(),
        nama_bendahara: namaBendahara.trim(),
        nama_kepala_sekolah: namaKepsek.trim(),
        nip_kepala_sekolah: nipKepsek.trim(),
        tahun_ajaran_aktif: safeTahunAktif,
        logo_url: savedPath,
      });
      await onAllReload(tahunAjaran);

      onNotify(
        'success',
        'Logo sekolah berhasil diunggah & disimpan',
        'Logo baru langsung diterapkan pada bilah navigasi dan kop surat LPJ.'
      );
    } catch (err) {
      onNotify('error', 'Gagal mengunggah logo sekolah', translateSupabaseError(err));
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSaveIdentitas = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!namaSekolah.trim()) {
      errs.namaSekolah = 'Nama sekolah wajib diisi.';
    }
    if (!namaOrganisasi.trim()) {
      errs.namaOrganisasi = 'Nama organisasi wajib diisi.';
    }
    if (!/^\d{4}\/\d{4}$/.test(tahunAktif.trim())) {
      errs.tahunAktif = 'Format tahun ajaran aktif harus YYYY/YYYY (contoh: 2026/2027).';
    }

    if (Object.keys(errs).length > 0) {
      setFormErrors(errs);
      return;
    }

    setFormErrors({});
    setSavingIdentitas(true);
    try {
      await savePengaturan(supabase, role, {
        nama_sekolah: namaSekolah.trim(),
        nama_organisasi: namaOrganisasi.trim(),
        nama_ketua_komite: namaKetua.trim(),
        nama_bendahara: namaBendahara.trim(),
        nama_kepala_sekolah: namaKepsek.trim(),
        nip_kepala_sekolah: nipKepsek.trim(),
        tahun_ajaran_aktif: tahunAktif.trim(),
        logo_url: logoPath,
      });
      await onAllReload(tahunAktif.trim());
      onNotify('success', 'Pengaturan sekolah berhasil disimpan');
    } catch (err) {
      const msg = translateSupabaseError(err);
      setFormErrors({ form: msg });
      onNotify('error', 'Gagal menyimpan pengaturan', msg);
    } finally {
      setSavingIdentitas(false);
    }
  };

  const handleSaveSaldoAwal = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (saldoKomite < 0) {
      errs.komite = 'Saldo awal Komite minimal Rp 0.';
    }
    if (saldoSeragam < 0) {
      errs.seragam = 'Saldo awal Seragam minimal Rp 0.';
    }

    const ringkasan = hitungRingkasanSaldo(saldoAwalList, pemasukanList, pengeluaranList);
    const netKomiteBaru = saldoKomite + ringkasan.pemasukanKomite - ringkasan.pengeluaranKomite;
    const netSeragamBaru =
      saldoSeragam + ringkasan.pemasukanSeragam - ringkasan.pengeluaranSeragam;

    if (netKomiteBaru < 0) {
      errs.komite = buildInsufficientBalanceMessage('komite', ringkasan.saldoKomite);
    }
    if (netSeragamBaru < 0) {
      errs.seragam = buildInsufficientBalanceMessage('seragam', ringkasan.saldoSeragam);
    }

    if (Object.keys(errs).length > 0) {
      setSaldoErrors(errs);
      return;
    }

    setSaldoErrors({});
    setSavingSaldo(true);
    try {
      await saveSaldoAwal(supabase, role, tahunAjaran, saldoKomite, saldoSeragam);
      await onAllReload(tahunAjaran);
      onNotify(
        'success',
        `Saldo awal TA ${tahunAjaran} berhasil disimpan`,
        `Komite: ${formatRupiah(saldoKomite)} · Seragam: ${formatRupiah(saldoSeragam)}`
      );
    } catch (err) {
      const msg = translateSupabaseError(err);
      setSaldoErrors({ form: msg });
      onNotify('error', 'Gagal menyimpan saldo awal', msg);
    } finally {
      setSavingSaldo(false);
    }
  };

  const handleAddCustomTahunAjaran = () => {
    const val = customTaInput.trim();
    if (!/^\d{4}\/\d{4}$/.test(val)) {
      onNotify('error', 'Format tahun ajaran tidak valid', 'Gunakan format YYYY/YYYY, misal 2025/2026.');
      return;
    }
    setCustomTaInput('');
    onChangeTahunAjaran(val);
  };

  const handleIsiDataContoh = async () => {
    setSeeding(true);
    try {
      const res = await isiDataContoh(supabase, role, tahunAjaran, kategoriList);
      await onAllReload(tahunAjaran);
      onNotify(
        'success',
        'Data contoh berhasil ditambahkan',
        `${res.pemasukanCount} pemasukan dan ${res.pengeluaranCount} pengeluaran (CTH-) pada TA ${tahunAjaran}.`
      );
    } catch (err) {
      onNotify('error', 'Gagal mengisi data contoh', translateSupabaseError(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleConfirmHapusContoh = async () => {
    setClearingSample(true);
    try {
      await hapusDataContoh(supabase, role, tahunAjaran);
      await onAllReload(tahunAjaran);
      setConfirmClearSample(false);
      onNotify(
        'success',
        'Data contoh berhasil dihapus',
        `Seluruh transaksi berawalan CTH- pada TA ${tahunAjaran} telah dibersihkan.`
      );
    } catch (err) {
      setConfirmClearSample(false);
      onNotify('error', 'Gagal menghapus data contoh', translateSupabaseError(err));
    } finally {
      setClearingSample(false);
    }
  };

  const handleUnduhBackup = async () => {
    setDownloadingBackup(true);
    try {
      const payload = await exportFullBackup(supabase, role);
      const jsonStr = JSON.stringify(payload, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `backup-bku-komite-${getTodayIso()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      onNotify(
        'success',
        'Berkas backup berhasil diunduh',
        `backup-bku-komite-${getTodayIso()}.json`
      );
    } catch (err) {
      onNotify('error', 'Gagal mengunduh backup', translateSupabaseError(err));
    } finally {
      setDownloadingBackup(false);
    }
  };

  const hasSampleRows =
    pemasukanList.some((p) => p.nomor_bukti.toUpperCase().startsWith('CTH-')) ||
    pengeluaranList.some((k) => k.nomor_bukti.toUpperCase().startsWith('CTH-'));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
          Pengaturan Sistem
        </h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Identitas sekolah, pejabat penandatangan LPJ, saldo awal tahun ajaran, dan pencadangan data
        </p>
      </div>

      {/* Bagian 1: Identitas Sekolah & Pejabat */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:px-6">
          <h2 className="text-base font-semibold text-amber-50">
            Identitas Sekolah &amp; Pejabat Penandatangan
          </h2>
          <p className="mt-0.5 text-xs text-blue-200/85">
            Data ini ditampilkan pada kop surat serta lembar pengesahan Laporan Pertanggungjawaban (LPJ).
          </p>
        </div>

        <form onSubmit={handleSaveIdentitas} noValidate className="space-y-4 p-5 sm:p-6">
          {formErrors.form && (
            <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-700">
              {formErrors.form}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="set-sekolah" className="block text-xs font-medium text-slate-700">
                Nama Sekolah <span className="text-red-600">*</span>
              </label>
              <input
                id="set-sekolah"
                type="text"
                value={namaSekolah}
                onChange={(e) => setNamaSekolah(e.target.value)}
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                  formErrors.namaSekolah
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-blue-950/20 focus:border-[#1d4ed8]'
                }`}
              />
              {formErrors.namaSekolah && (
                <p className="mt-1 text-xs text-red-600">{formErrors.namaSekolah}</p>
              )}
            </div>

            <div>
              <label htmlFor="set-org" className="block text-xs font-medium text-slate-700">
                Nama Organisasi <span className="text-red-600">*</span>
              </label>
              <input
                id="set-org"
                type="text"
                value={namaOrganisasi}
                onChange={(e) => setNamaOrganisasi(e.target.value)}
                placeholder="Komite Sekolah"
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                  formErrors.namaOrganisasi
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-blue-950/20 focus:border-[#1d4ed8]'
                }`}
              />
              {formErrors.namaOrganisasi && (
                <p className="mt-1 text-xs text-red-600">{formErrors.namaOrganisasi}</p>
              )}
            </div>

            <div>
              <label htmlFor="set-ketua" className="block text-xs font-medium text-slate-700">
                Nama Ketua Komite
              </label>
              <input
                id="set-ketua"
                type="text"
                value={namaKetua}
                onChange={(e) => setNamaKetua(e.target.value)}
                placeholder="Nama lengkap beserta gelar"
                className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="set-bendahara" className="block text-xs font-medium text-slate-700">
                Nama Bendahara Komite
              </label>
              <input
                id="set-bendahara"
                type="text"
                value={namaBendahara}
                onChange={(e) => setNamaBendahara(e.target.value)}
                placeholder="Nama lengkap beserta gelar"
                className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="set-kepsek" className="block text-xs font-medium text-slate-700">
                Nama Kepala Sekolah
              </label>
              <input
                id="set-kepsek"
                type="text"
                value={namaKepsek}
                onChange={(e) => setNamaKepsek(e.target.value)}
                placeholder="Nama lengkap beserta gelar"
                className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="set-nip" className="block text-xs font-medium text-slate-700">
                NIP / NUPTK Kepala Sekolah
              </label>
              <input
                id="set-nip"
                type="text"
                value={nipKepsek}
                onChange={(e) => setNipKepsek(e.target.value)}
                placeholder="Kosongkan atau isi '-' bila tidak ada"
                className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 font-[family-name:var(--font-mono)] text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="set-ta" className="block text-xs font-medium text-slate-700">
                Tahun Ajaran Aktif <span className="text-red-600">*</span>
              </label>
              <input
                id="set-ta"
                type="text"
                value={tahunAktif}
                onChange={(e) => setTahunAktif(e.target.value)}
                placeholder="2026/2027"
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 font-[family-name:var(--font-mono)] text-sm text-slate-900 focus:outline-none ${
                  formErrors.tahunAktif
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-blue-950/20 focus:border-[#1d4ed8]'
                }`}
              />
              {formErrors.tahunAktif && (
                <p className="mt-1 text-xs text-red-600">{formErrors.tahunAktif}</p>
              )}
            </div>

            {/* Upload Logo Sekolah */}
            <div>
              <span className="block text-xs font-medium text-slate-700">
                Logo Sekolah (Opsional · PNG, JPG, WebP, SVG)
              </span>
              <div className="mt-1.5 flex items-center gap-3">
                {(localLogoPreview || logoSignedUrl) && logoPath && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={localLogoPreview || logoSignedUrl || ''}
                    alt="Logo Sekolah"
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 rounded-lg border border-slate-200 bg-slate-50/70 object-contain p-0.5"
                  />
                )}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  {uploadingLogo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  {uploadingLogo ? 'Mengunggah...' : 'Unggah Logo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg"
                    onChange={handleUploadLogo}
                    disabled={uploadingLogo}
                    className="hidden"
                  />
                </label>
                {logoPath && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogoPath(null);
                      setLocalLogoPreview(null);
                    }}
                    className="text-xs text-red-600 hover:underline"
                  >
                    Hapus Logo
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-blue-900/10 pt-4">
            <button
              type="submit"
              disabled={savingIdentitas || uploadingLogo}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2.5 text-sm font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
            >
              {savingIdentitas ? (
                <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
              ) : (
                <Save className="h-4 w-4 text-amber-300" />
              )}
              {savingIdentitas ? 'Menyimpan...' : 'Simpan Pengaturan Sekolah'}
            </button>
          </div>
        </form>
      </section>

      {/* Bagian 2: Saldo Awal per Tahun Ajaran */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-amber-50">
              Saldo Awal per Tahun Ajaran
            </h2>
            <p className="mt-0.5 text-xs text-blue-200/85">
              Saldo sisa tahun sebelumnya yang dibawa masuk ke awal tahun ajaran (minimal Rp 0)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Pilih Tahun Ajaran Saldo Awal"
              value={tahunAjaran}
              onChange={(e) => onChangeTahunAjaran(e.target.value)}
              className="rounded-lg border border-amber-300/35 bg-white/10 px-3 py-2 font-[family-name:var(--font-mono)] text-xs font-semibold text-amber-50 focus:border-amber-300 focus:outline-none"
            >
              {tahunAjaranOptions.map((ta) => (
                <option key={ta} value={ta} className="bg-[#0a1c40] text-amber-50">
                  TA {ta}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={customTaInput}
                onChange={(e) => setCustomTaInput(e.target.value)}
                placeholder="Mis. 2024/2025"
                className="w-28 rounded-lg border border-amber-300/35 bg-white/10 px-2.5 py-2 font-[family-name:var(--font-mono)] text-xs text-amber-50 placeholder:text-blue-200/60 focus:border-amber-300 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomTahunAjaran}
                className="rounded-lg border border-amber-300/45 bg-amber-400/20 px-2.5 py-2 text-xs font-semibold text-amber-50 hover:bg-amber-400/30"
              >
                Buka TA
              </button>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveSaldoAwal} noValidate className="space-y-4 p-5 sm:p-6">
          {saldoErrors.form && (
            <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-700">
              {saldoErrors.form}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="sa-komite" className="block text-xs font-medium text-slate-700">
                Saldo Awal Komite (TA {tahunAjaran})
              </label>
              <div className="mt-1.5">
                <RupiahInput
                  id="sa-komite"
                  value={saldoKomite}
                  onChange={setSaldoKomite}
                  placeholder="0"
                  error={saldoErrors.komite}
                />
              </div>
            </div>

            <div>
              <label htmlFor="sa-seragam" className="block text-xs font-medium text-slate-700">
                Saldo Awal Seragam (TA {tahunAjaran})
              </label>
              <div className="mt-1.5">
                <RupiahInput
                  id="sa-seragam"
                  value={saldoSeragam}
                  onChange={setSaldoSeragam}
                  placeholder="0"
                  error={saldoErrors.seragam}
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-blue-900/10 pt-4">
            <button
              type="submit"
              disabled={savingSaldo}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2.5 text-sm font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
            >
              {savingSaldo ? (
                <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
              ) : (
                <Save className="h-4 w-4 text-amber-300" />
              )}
              {savingSaldo ? 'Menyimpan...' : `Simpan Saldo Awal (${tahunAjaran})`}
            </button>
          </div>
        </form>
      </section>

      {/* Bagian 3: Data Contoh & Unduh Backup JSON */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:px-6">
          <h2 className="text-base font-semibold text-amber-50">
            Data Contoh &amp; Pencadangan (Backup)
          </h2>
          <p className="mt-0.5 text-xs text-blue-200/85">
            Gunakan data contoh berawalan kode bukti{' '}
            <code className="font-[family-name:var(--font-mono)] text-amber-200">CTH-</code> untuk
            simulasi pada Tahun Ajaran <strong className="text-amber-200">{tahunAjaran}</strong>,
            atau unduh salinan penuh seluruh tabel database dalam format JSON.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 p-5 sm:p-6">
          <button
            type="button"
            disabled={seeding}
            onClick={handleIsiDataContoh}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-400/80 bg-amber-50 px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-[#0c214a] hover:bg-amber-100/80 disabled:opacity-50"
          >
            {seeding ? (
              <Loader2 className="h-4 w-4 animate-spin text-amber-700" />
            ) : (
              <DatabaseBackup className="h-4 w-4 text-amber-700" />
            )}
            {seeding ? 'Mengisi Data Contoh...' : 'Isi Data Contoh'}
          </button>

          <button
            type="button"
            disabled={!hasSampleRows || clearingSample}
            onClick={() => setConfirmClearSample(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-red-700 hover:bg-red-50 disabled:opacity-40"
          >
            <Trash2 className="h-4 w-4" />
            Hapus Data Contoh
          </button>

          <button
            type="button"
            disabled={downloadingBackup}
            onClick={handleUnduhBackup}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-950/20 bg-white px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-[#0f295c] hover:bg-blue-50/60 disabled:opacity-50"
          >
            {downloadingBackup ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#1d4ed8]" />
            ) : (
              <Download className="h-4 w-4 text-[#1d4ed8]" />
            )}
            {downloadingBackup ? 'Menyiapkan Backup...' : 'Unduh Backup (.json)'}
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClearSample}
        title="Hapus Seluruh Data Contoh (CTH-)?"
        description={`Tindakan ini akan menghapus seluruh pengeluaran berawalan CTH- terlebih dahulu, lalu menghapus pemasukan berawalan CTH- pada Tahun Ajaran ${tahunAjaran}. Data transaksi asli Anda tidak akan terhapus.`}
        confirmLabel="Ya, Hapus Data Contoh"
        loading={clearingSample}
        onCancel={() => setConfirmClearSample(false)}
        onConfirm={handleConfirmHapusContoh}
      />
    </div>
  );
}
