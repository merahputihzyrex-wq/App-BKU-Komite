'use client';

import React, { useMemo, useState } from 'react';
import {
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  Kategori,
  MetodePembayaran,
  Pemasukan,
  Pengeluaran,
  SaldoAwal,
  SumberDana,
  UserRole,
} from '@/lib/types';
import {
  formatRupiah,
  formatTanggalIndonesia,
  getTodayIso,
  labelSumberDana,
  NAMA_BULAN,
} from '@/lib/format';
import {
  deletePengeluaran,
  getBuktiSignedUrl,
  savePengeluaran,
  uploadBuktiFile,
} from '@/lib/services';
import { buildInsufficientBalanceMessage, translateSupabaseError } from '@/lib/errors';
import { hitungRingkasanSaldo, hitungSisaSaldoTersedia } from '@/lib/ledger';
import { compressImageFile } from '@/lib/image-compress';
import { ConfirmDialog, ModalDialog, RupiahInput } from './ui-primitives';

type SortOption = 'tanggal_desc' | 'tanggal_asc' | 'jumlah_desc' | 'jumlah_asc' | 'bukti_asc';

export function PengeluaranView({
  supabase,
  role,
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  kategoriList,
  pemasukanList,
  pengeluaranList,
  saldoAwalList,
  onDataChanged,
  onNotify,
}: {
  supabase: SupabaseClient;
  role: UserRole;
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  kategoriList: Kategori[];
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  saldoAwalList: SaldoAwal[];
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}) {
  const isAdmin = role === 'admin';

  // Filter & Pencarian
  const [search, setSearch] = useState('');
  const [filterBulan, setFilterBulan] = useState('all');
  const [filterKategori, setFilterKategori] = useState('all');
  const [filterSumber, setFilterSumber] = useState<'all' | SumberDana>('all');
  const [sortBy, setSortBy] = useState<SortOption>('tanggal_desc');

  // State Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Pengeluaran | null>(null);
  const [tanggal, setTanggal] = useState(getTodayIso());
  const [nomorBukti, setNomorBukti] = useState('');
  const [sumber, setSumber] = useState<SumberDana>('komite');
  const [kategoriIdStr, setKategoriIdStr] = useState('');
  const [uraian, setUraian] = useState('');
  const [penerima, setPenerima] = useState('');
  const [jumlah, setJumlah] = useState<number>(0);
  const [metode, setMetode] = useState<MetodePembayaran>('tunai');
  const [catatan, setCatatan] = useState('');
  const [existingBuktiUrl, setExistingBuktiUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [compressedInfo, setCompressedInfo] = useState<{
    blob: Blob;
    ext: 'jpg' | 'png';
    mimeType: string;
    sizeKb: number;
  } | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // State Pratinjau Foto Bukti
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewSignedUrl, setPreviewSignedUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // State Hapus
  const [deleteTarget, setDeleteTarget] = useState<Pengeluaran | null>(null);
  const [deleting, setDeleting] = useState(false);

  const katMap = useMemo(() => {
    const m = new Map<string, Kategori>();
    for (const k of kategoriList) {
      m.set(String(k.id), k);
    }
    return m;
  }, [kategoriList]);

  const ringkasan = useMemo(
    () => hitungRingkasanSaldo(saldoAwalList, pemasukanList, pengeluaranList),
    [saldoAwalList, pemasukanList, pengeluaranList]
  );

  const sisaSaldoDipilih = useMemo(
    () => hitungSisaSaldoTersedia(sumber, ringkasan, editingItem),
    [sumber, ringkasan, editingItem]
  );

  const selectableCategories = useMemo(() => {
    return kategoriList.filter(
      (k) => k.aktif || (editingItem && String(k.id) === String(editingItem.kategori_id))
    );
  }, [kategoriList, editingItem]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = pengeluaranList.filter((item) => {
      if (filterSumber !== 'all' && item.sumber !== filterSumber) return false;
      if (filterKategori !== 'all' && String(item.kategori_id) !== filterKategori) return false;
      if (filterBulan !== 'all') {
        const m = item.tanggal.slice(5, 7);
        if (m !== filterBulan) return false;
      }
      if (q) {
        const matchBukti = item.nomor_bukti.toLowerCase().includes(q);
        const matchUraian = item.uraian.toLowerCase().includes(q);
        const matchPenerima = (item.penerima || '').toLowerCase().includes(q);
        const matchCatatan = (item.catatan || '').toLowerCase().includes(q);
        if (!matchBukti && !matchUraian && !matchPenerima && !matchCatatan) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'tanggal_asc') {
        return a.tanggal.localeCompare(b.tanggal) || a.nomor_bukti.localeCompare(b.nomor_bukti);
      }
      if (sortBy === 'jumlah_desc') {
        return Number(b.jumlah) - Number(a.jumlah);
      }
      if (sortBy === 'jumlah_asc') {
        return Number(a.jumlah) - Number(b.jumlah);
      }
      if (sortBy === 'bukti_asc') {
        return a.nomor_bukti.localeCompare(b.nomor_bukti);
      }
      return b.tanggal.localeCompare(a.tanggal) || b.nomor_bukti.localeCompare(a.nomor_bukti);
    });

    return list;
  }, [pengeluaranList, search, filterBulan, filterKategori, filterSumber, sortBy]);

  const filteredSummary = useMemo(() => {
    let komite = 0;
    let seragam = 0;
    for (const k of filteredList) {
      const val = Math.round(Number(k.jumlah) || 0);
      if (k.sumber === 'komite') komite += val;
      else seragam += val;
    }
    return { komite, seragam, total: komite + seragam };
  }, [filteredList]);

  const openCreateModal = () => {
    const firstActiveKat = kategoriList.find((k) => k.aktif);
    setEditingItem(null);
    setTanggal(getTodayIso());
    setNomorBukti('');
    setSumber('komite');
    setKategoriIdStr(firstActiveKat ? String(firstActiveKat.id) : '');
    setUraian('');
    setPenerima('');
    setJumlah(0);
    setMetode('tunai');
    setCatatan('');
    setExistingBuktiUrl(null);
    setSelectedFile(null);
    setCompressedInfo(null);
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEditModal = (item: Pengeluaran) => {
    setEditingItem(item);
    setTanggal(item.tanggal.slice(0, 10));
    setNomorBukti(item.nomor_bukti);
    setSumber(item.sumber);
    setKategoriIdStr(String(item.kategori_id));
    setUraian(item.uraian);
    setPenerima(item.penerima || '');
    setJumlah(Math.round(Number(item.jumlah) || 0));
    setMetode(item.metode);
    setCatatan(item.catatan || '');
    setExistingBuktiUrl(item.bukti_url);
    setSelectedFile(null);
    setCompressedInfo(null);
    setFieldErrors({});
    setFormOpen(true);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFieldErrors((prev) => ({ ...prev, bukti: '' }));
    setCompressing(true);
    try {
      const res = await compressImageFile(file, 1024 * 1024);
      setSelectedFile(file);
      setCompressedInfo({
        ...res,
        sizeKb: Math.max(1, Math.round(res.blob.size / 1024)),
      });
    } catch (err) {
      setSelectedFile(null);
      setCompressedInfo(null);
      setFieldErrors((prev) => ({
        ...prev,
        bukti: translateSupabaseError(err),
      }));
    } finally {
      setCompressing(false);
    }
  };

  const handleViewBukti = async (item: Pengeluaran) => {
    if (!item.bukti_url) return;
    setPreviewTitle(`Bukti ${item.nomor_bukti} · ${item.uraian}`);
    setPreviewSignedUrl(null);
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      const signed = await getBuktiSignedUrl(supabase, item.bukti_url);
      setPreviewSignedUrl(signed);
    } catch (err) {
      const msg = translateSupabaseError(err);
      onNotify('error', 'Gagal memuat foto bukti', msg);
      setPreviewOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!tanggal) {
      errs.tanggal = 'Tanggal pengeluaran wajib diisi.';
    }

    const cleanBukti = nomorBukti.trim();
    if (!cleanBukti) {
      errs.nomorBukti = 'Nomor bukti wajib diisi (contoh: BKK-001/XII/2026).';
    } else {
      const duplicateInPengeluaran = pengeluaranList.some(
        (k) =>
          k.nomor_bukti.trim().toLowerCase() === cleanBukti.toLowerCase() &&
          (!editingItem || String(k.id) !== String(editingItem.id))
      );
      const duplicateInPemasukan = pemasukanList.some(
        (p) => p.nomor_bukti.trim().toLowerCase() === cleanBukti.toLowerCase()
      );
      if (duplicateInPengeluaran || duplicateInPemasukan) {
        errs.nomorBukti = `Nomor bukti "${cleanBukti}" sudah digunakan pada tahun ajaran ${tahunAjaran}.`;
      }
    }

    const selectedKatObj = kategoriList.find((k) => String(k.id) === kategoriIdStr);
    if (!selectedKatObj) {
      errs.kategori = 'Kategori pengeluaran wajib dipilih.';
    }

    if (!uraian.trim()) {
      errs.uraian = 'Uraian pengeluaran wajib diisi.';
    }

    if (!jumlah || jumlah <= 0) {
      errs.jumlah = 'Jumlah pengeluaran wajib lebih dari Rp 0.';
    } else if (jumlah > sisaSaldoDipilih) {
      errs.jumlah = buildInsufficientBalanceMessage(sumber, sisaSaldoDipilih);
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      let finalBuktiPath: string | null = existingBuktiUrl;
      if (compressedInfo) {
        finalBuktiPath = await uploadBuktiFile(
          supabase,
          role,
          tahunAjaran,
          compressedInfo.blob,
          compressedInfo.ext,
          compressedInfo.mimeType
        );
      }

      await savePengeluaran(
        supabase,
        role,
        {
          tahun_ajaran: tahunAjaran,
          tanggal,
          nomor_bukti: cleanBukti,
          sumber,
          kategori_id: selectedKatObj!.id,
          uraian: uraian.trim(),
          penerima: penerima.trim() || null,
          jumlah,
          metode,
          bukti_url: finalBuktiPath,
          catatan: catatan.trim() || null,
        },
        editingItem?.id
      );

      await onDataChanged();
      setFormOpen(false);
      onNotify(
        'success',
        editingItem ? 'Pengeluaran berhasil diperbarui' : 'Pengeluaran berhasil disimpan',
        `${cleanBukti} · ${labelSumberDana(sumber)} · ${formatRupiah(jumlah)}`
      );
    } catch (err) {
      const msg = translateSupabaseError(err);
      setFieldErrors({ form: msg });
      onNotify('error', 'Gagal menyimpan pengeluaran', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePengeluaran(supabase, role, deleteTarget);
      await onDataChanged();
      onNotify(
        'success',
        'Pengeluaran berhasil dihapus',
        `Bukti ${deleteTarget.nomor_bukti} telah dihapus dan saldo dikembalikan.`
      );
      setDeleteTarget(null);
    } catch (err) {
      const msg = translateSupabaseError(err);
      onNotify('error', 'Gagal menghapus pengeluaran', msg);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
            Data Pengeluaran
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Belanja operasional dan kegiatan berdasarkan sumber dana serta kategori RKAS
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8]"
          >
            <Plus className="h-4 w-4 text-amber-300" />
            Tambah Pengeluaran
          </button>
        )}
      </div>

      {/* Kartu Ringkasan Saldo Tersedia & Pengeluaran Terfilter */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-white via-[#f7faff] to-[#eef4ff] px-4 py-3.5 shadow-2xs">
          <p className="text-xs font-medium text-[#0f295c]">Sisa Saldo Komite Tersedia</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-lg font-bold text-[#0b1d3d] tabular-nums">
            {formatRupiah(ringkasan.saldoKomite)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Terpakai (filter): {formatRupiah(filteredSummary.komite)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-white via-[#fafcff] to-[#fdf7e8] px-4 py-3.5 shadow-2xs">
          <p className="text-xs font-medium text-[#0f295c]">Sisa Saldo Seragam Tersedia</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-lg font-bold text-[#0b1d3d] tabular-nums">
            {formatRupiah(ringkasan.saldoSeragam)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Terpakai (filter): {formatRupiah(filteredSummary.seragam)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-400/50 bg-gradient-to-br from-[#0a1e46] via-[#123270] to-[#081530] px-4 py-3.5 text-white shadow-2xs">
          <p className="text-xs font-medium text-amber-300">Total Pengeluaran ({filteredList.length} transaksi)</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-lg font-bold text-amber-50 tabular-nums">
            {formatRupiah(filteredSummary.total)}
          </p>
          <p className="mt-0.5 text-[11px] text-blue-200/85">
            Total kas tersisa: {formatRupiah(ringkasan.totalKas)}
          </p>
        </div>
      </div>

      {/* Baris Filter & Pencarian */}
      <div className="rounded-xl border border-amber-400/35 bg-gradient-to-r from-white via-[#f8fbff] to-[#fdfaf0] p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari bukti, uraian, atau penerima..."
              aria-label="Cari pengeluaran"
              className="w-full rounded-lg border border-blue-950/20 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter Tahun Ajaran"
            value={tahunAjaran}
            onChange={(e) => onChangeTahunAjaran(e.target.value)}
            className="rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
          >
            {tahunAjaranOptions.map((ta) => (
              <option key={ta} value={ta}>
                TA {ta}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Bulan"
            value={filterBulan}
            onChange={(e) => setFilterBulan(e.target.value)}
            className="rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
          >
            <option value="all">Semua Bulan</option>
            {NAMA_BULAN.map((nama, idx) => {
              const val = String(idx + 1).padStart(2, '0');
              return (
                <option key={val} value={val}>
                  {nama}
                </option>
              );
            })}
          </select>

          <select
            aria-label="Filter Kategori"
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value)}
            className="rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
          >
            <option value="all">Semua Kategori</option>
            {kategoriList.map((k) => (
              <option key={String(k.id)} value={String(k.id)}>
                {k.kode} - {k.nama}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-1 lg:grid-cols-1">
            <select
              aria-label="Filter Sumber Dana"
              value={filterSumber}
              onChange={(e) => setFilterSumber(e.target.value as 'all' | SumberDana)}
              className="rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
            >
              <option value="all">Semua Sumber</option>
              <option value="komite">Komite</option>
              <option value="seragam">Seragam</option>
            </select>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-blue-900/10 pt-3">
          <span className="text-xs text-slate-500">
            Menampilkan {filteredList.length} dari {pengeluaranList.length} pengeluaran
          </span>
          <select
            aria-label="Urutkan Pengeluaran"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-lg border border-blue-950/20 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
          >
            <option value="tanggal_desc">Urut: Tanggal Terbaru</option>
            <option value="tanggal_asc">Urut: Tanggal Terlama</option>
            <option value="jumlah_desc">Urut: Jumlah Terbesar</option>
            <option value="jumlah_asc">Urut: Jumlah Terkecil</option>
            <option value="bukti_asc">Urut: Nomor Bukti (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Tabel Pengeluaran */}
      <div className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">Tidak ada data pengeluaran</p>
            <p className="mt-1 text-xs text-slate-500">
              {pengeluaranList.length === 0
                ? `Belum ada pengeluaran yang dicatat pada Tahun Ajaran ${tahunAjaran}.`
                : 'Tidak ada data yang cocok dengan kata kunci atau filter yang dipilih.'}
            </p>
            {isAdmin && pengeluaranList.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-xs font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8]"
              >
                <Plus className="h-3.5 w-3.5 text-amber-300" />
                Catat Pengeluaran Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] text-xs font-semibold text-amber-50">
                <tr>
                  <th className="w-10 px-4 py-3">No</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Nomor Bukti</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Uraian &amp; Penerima</th>
                  <th className="px-4 py-3">Sumber · Metode</th>
                  <th className="px-4 py-3">Bukti</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  {isAdmin && <th className="w-24 px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-900/10">
                {filteredList.map((item, idx) => {
                  const kat = katMap.get(String(item.kategori_id));
                  return (
                    <tr key={String(item.id)} className="hover:bg-blue-50/50">
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-700">
                        {formatTanggalIndonesia(item.tanggal)}
                      </td>
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold whitespace-nowrap text-[#0f295c]">
                        {item.nomor_bukti}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <span className="font-[family-name:var(--font-mono)] font-semibold text-[#163a82]">
                          {kat?.kode || '-'}
                        </span>
                        {kat?.nama ? ` · ${kat.nama}` : ''}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">{item.uraian}</p>
                        {(item.penerima || item.catatan) && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {item.penerima ? `Penerima: ${item.penerima}` : ''}
                            {item.penerima && item.catatan ? ' · ' : ''}
                            {item.catatan ? item.catatan : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-700">
                        <span className="font-medium text-slate-900">
                          {labelSumberDana(item.sumber)}
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span className="text-slate-500">
                          {item.metode === 'transfer' ? 'Transfer' : 'Tunai'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {item.bukti_url ? (
                          <button
                            type="button"
                            onClick={() => handleViewBukti(item)}
                            className="inline-flex items-center gap-1 font-medium text-[#163a82] hover:underline"
                          >
                            <ImageIcon className="h-3.5 w-3.5 text-amber-600" />
                            Lihat
                          </button>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold whitespace-nowrap text-amber-700 tabular-nums">
                        {formatRupiah(item.jumlah)}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              title="Ubah pengeluaran"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              title="Hapus pengeluaran"
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Ubah Pengeluaran */}
      {isAdmin && (
        <ModalDialog
          open={formOpen}
          title={editingItem ? 'Ubah Data Pengeluaran' : 'Tambah Pengeluaran Baru'}
          subtitle={`Tahun Ajaran ${tahunAjaran}`}
          maxWidth="max-w-xl"
          onClose={() => !saving && setFormOpen(false)}
        >
          <form onSubmit={handleSave} noValidate className="space-y-4">
            {fieldErrors.form && (
              <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-700">
                {fieldErrors.form}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="out-tanggal" className="block text-xs font-medium text-slate-700">
                  Tanggal <span className="text-red-600">*</span>
                </label>
                <input
                  id="out-tanggal"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                    fieldErrors.tanggal
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-blue-950/20 focus:border-[#1d4ed8]'
                  }`}
                />
                {fieldErrors.tanggal && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.tanggal}</p>
                )}
              </div>

              <div>
                <label htmlFor="out-bukti" className="block text-xs font-medium text-slate-700">
                  Nomor Bukti <span className="text-red-600">*</span>
                </label>
                <input
                  id="out-bukti"
                  type="text"
                  value={nomorBukti}
                  onChange={(e) => setNomorBukti(e.target.value)}
                  placeholder="BKK-001/XII/2026"
                  className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 font-[family-name:var(--font-mono)] text-sm text-slate-900 focus:outline-none ${
                    fieldErrors.nomorBukti
                      ? 'border-red-400 focus:border-red-500'
                      : 'border-blue-950/20 focus:border-[#1d4ed8]'
                  }`}
                />
                {fieldErrors.nomorBukti && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.nomorBukti}</p>
                )}
              </div>
            </div>

            {/* Sumber Dana + Informasi Sisa Saldo Real-time */}
            <div className="rounded-lg border border-amber-400/35 bg-gradient-to-r from-[#eef4ff] via-white to-[#fef9eb] p-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-center">
                <div>
                  <label htmlFor="out-sumber" className="block text-xs font-medium text-slate-700">
                    Sumber Dana <span className="text-red-600">*</span>
                  </label>
                  <select
                    id="out-sumber"
                    value={sumber}
                    onChange={(e) => setSumber(e.target.value as SumberDana)}
                    className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
                  >
                    <option value="komite">Komite</option>
                    <option value="seragam">Seragam</option>
                  </select>
                </div>

                <div className="sm:text-right">
                  <p className="text-xs text-slate-500">
                    Sisa Saldo {labelSumberDana(sumber)} Tersedia
                  </p>
                  <p
                    className={`mt-1 font-[family-name:var(--font-mono)] text-base font-bold tabular-nums ${
                      jumlah > sisaSaldoDipilih ? 'text-red-600' : 'text-[#0f295c]'
                    }`}
                  >
                    {formatRupiah(sisaSaldoDipilih)}
                  </p>
                  {jumlah > 0 && jumlah <= sisaSaldoDipilih && (
                    <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[11px] text-slate-500 tabular-nums">
                      Saldo setelah transaksi: {formatRupiah(sisaSaldoDipilih - jumlah)}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="out-kategori" className="block text-xs font-medium text-slate-700">
                Kategori Belanja <span className="text-red-600">*</span>
              </label>
              <select
                id="out-kategori"
                value={kategoriIdStr}
                onChange={(e) => setKategoriIdStr(e.target.value)}
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                  fieldErrors.kategori
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-blue-950/20 focus:border-[#1d4ed8]'
                }`}
              >
                <option value="">-- Pilih Kategori --</option>
                {selectableCategories.map((k) => (
                  <option key={String(k.id)} value={String(k.id)}>
                    {k.kode} - {k.nama} {!k.aktif ? '(Nonaktif)' : ''}
                  </option>
                ))}
              </select>
              {fieldErrors.kategori && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.kategori}</p>
              )}
            </div>

            <div>
              <label htmlFor="out-uraian" className="block text-xs font-medium text-slate-700">
                Uraian Pengeluaran <span className="text-red-600">*</span>
              </label>
              <input
                id="out-uraian"
                type="text"
                value={uraian}
                onChange={(e) => setUraian(e.target.value)}
                placeholder="Contoh: Pembelian kertas HVS dan tinta sekretariat komite"
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                  fieldErrors.uraian
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-blue-950/20 focus:border-[#1d4ed8]'
                }`}
              />
              {fieldErrors.uraian && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.uraian}</p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="out-jumlah" className="block text-xs font-medium text-slate-700">
                  Jumlah Pengeluaran <span className="text-red-600">*</span>
                </label>
                <div className="mt-1.5">
                  <RupiahInput
                    id="out-jumlah"
                    value={jumlah}
                    onChange={setJumlah}
                    placeholder="1.200.000"
                    error={
                      fieldErrors.jumlah ||
                      (jumlah > sisaSaldoDipilih
                        ? buildInsufficientBalanceMessage(sumber, sisaSaldoDipilih)
                        : undefined)
                    }
                  />
                </div>
              </div>

              <div>
                <label htmlFor="out-metode" className="block text-xs font-medium text-slate-700">
                  Metode Pembayaran <span className="text-red-600">*</span>
                </label>
                <select
                  id="out-metode"
                  value={metode}
                  onChange={(e) => setMetode(e.target.value as MetodePembayaran)}
                  className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
                >
                  <option value="tunai">Tunai</option>
                  <option value="transfer">Transfer</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="out-penerima" className="block text-xs font-medium text-slate-700">
                Penerima (Opsional)
              </label>
              <input
                id="out-penerima"
                type="text"
                value={penerima}
                onChange={(e) => setPenerima(e.target.value)}
                placeholder="Nama toko, rekanan, atau penerima dana"
                className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            {/* Upload Foto Bukti (JPG / PNG, dikompres otomatis di browser <= 1 MB) */}
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Foto Bukti / Nota (Opsional · JPG atau PNG)
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 rounded-lg border border-dashed border-blue-950/25 bg-blue-50/40 p-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-blue-950/20 bg-white px-3 py-1.5 text-xs font-medium text-[#0f295c] hover:bg-blue-50">
                  <Upload className="h-3.5 w-3.5 text-amber-600" />
                  {compressing ? 'Mengompres...' : 'Pilih Gambar'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>

                {selectedFile && compressedInfo ? (
                  <div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-xs text-slate-700">
                    <span className="truncate">
                      {selectedFile.name} ({compressedInfo.sizeKb} KB siap unggah)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedFile(null);
                        setCompressedInfo(null);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : existingBuktiUrl ? (
                  <div className="flex flex-1 items-center justify-between gap-2 text-xs text-[#163a82]">
                    <span>Lampiran foto bukti sudah tersimpan</span>
                    <button
                      type="button"
                      onClick={() => setExistingBuktiUrl(null)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Hapus Lampiran
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">
                    Otomatis dikompres di browser maksimal ~1 MB
                  </span>
                )}
              </div>
              {fieldErrors.bukti && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.bukti}</p>
              )}
            </div>

            <div>
              <label htmlFor="out-catatan" className="block text-xs font-medium text-slate-700">
                Catatan Tambahan (Opsional)
              </label>
              <textarea
                id="out-catatan"
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Keterangan tambahan bila diperlukan"
                className="mt-1.5 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-blue-900/10 pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={() => setFormOpen(false)}
                className="rounded-lg border border-blue-950/20 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50/60"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving || compressing}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-sm font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin text-amber-300" />}
                {saving ? 'Menyimpan...' : 'Simpan Pengeluaran'}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* Modal Pratinjau Foto Bukti */}
      <ModalDialog
        open={previewOpen}
        title="Lampiran Bukti Pengeluaran"
        subtitle={previewTitle}
        maxWidth="max-w-2xl"
        onClose={() => setPreviewOpen(false)}
      >
        {previewLoading ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-[#1d4ed8]" />
            <p className="text-xs">Membuat tautan aman (Signed URL)...</p>
          </div>
        ) : previewSignedUrl ? (
          <div className="flex flex-col items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewSignedUrl}
              alt={previewTitle}
              referrerPolicy="no-referrer"
              className="max-h-[70vh] w-auto rounded-lg border border-slate-200 object-contain"
            />
          </div>
        ) : (
          <p className="py-8 text-center text-sm text-slate-500">
            Berkas bukti tidak dapat ditampilkan.
          </p>
        )}
      </ModalDialog>

      {/* Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi Pengeluaran?"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus pengeluaran nomor bukti ${deleteTarget.nomor_bukti} (${labelSumberDana(
                deleteTarget.sumber
              )}) sebesar ${formatRupiah(deleteTarget.jumlah)}? Saldo sumber dana akan bertambah kembali secara otomatis.`
            : ''
        }
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
