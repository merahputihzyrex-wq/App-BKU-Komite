'use client';

import React, { useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Pemasukan, Pengeluaran, SaldoAwal, SumberDana, UserRole } from '@/lib/types';
import {
  formatRupiah,
  formatTanggalIndonesia,
  getTodayIso,
  labelSumberDana,
  NAMA_BULAN,
} from '@/lib/format';
import { deletePemasukan, savePemasukan } from '@/lib/services';
import { buildInsufficientBalanceMessage, translateSupabaseError } from '@/lib/errors';
import { hitungRingkasanSaldo } from '@/lib/ledger';
import { ConfirmDialog, ModalDialog, RupiahInput } from './ui-primitives';

type SortOption = 'tanggal_desc' | 'tanggal_asc' | 'jumlah_desc' | 'jumlah_asc' | 'bukti_asc';

export function PemasukanView({
  supabase,
  role,
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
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
  pemasukanList: Pemasukan[];
  pengeluaranList: Pengeluaran[];
  saldoAwalList: SaldoAwal[];
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}) {
  const isAdmin = role === 'admin';

  // Filter & Pencarian
  const [search, setSearch] = useState('');
  const [filterBulan, setFilterBulan] = useState('all'); // 'all' | '01'..'12'
  const [filterSumber, setFilterSumber] = useState<'all' | SumberDana>('all');
  const [sortBy, setSortBy] = useState<SortOption>('tanggal_desc');

  // State Modal Tambah / Ubah
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Pemasukan | null>(null);
  const [tanggal, setTanggal] = useState(getTodayIso());
  const [nomorBukti, setNomorBukti] = useState('');
  const [sumber, setSumber] = useState<SumberDana>('komite');
  const [jumlah, setJumlah] = useState<number>(0);
  const [keterangan, setKeterangan] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  // State Hapus
  const [deleteTarget, setDeleteTarget] = useState<Pemasukan | null>(null);
  const [deleting, setDeleting] = useState(false);

  const ringkasan = useMemo(
    () => hitungRingkasanSaldo(saldoAwalList, pemasukanList, pengeluaranList),
    [saldoAwalList, pemasukanList, pengeluaranList]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = pemasukanList.filter((item) => {
      if (filterSumber !== 'all' && item.sumber !== filterSumber) return false;
      if (filterBulan !== 'all') {
        const m = item.tanggal.slice(5, 7);
        if (m !== filterBulan) return false;
      }
      if (q) {
        const matchBukti = item.nomor_bukti.toLowerCase().includes(q);
        const matchKet = (item.keterangan || '').toLowerCase().includes(q);
        if (!matchBukti && !matchKet) return false;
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
  }, [pemasukanList, search, filterBulan, filterSumber, sortBy]);

  const filteredSummary = useMemo(() => {
    let komite = 0;
    let seragam = 0;
    for (const p of filteredList) {
      const val = Math.round(Number(p.jumlah) || 0);
      if (p.sumber === 'komite') komite += val;
      else seragam += val;
    }
    return { komite, seragam, total: komite + seragam };
  }, [filteredList]);

  const openCreateModal = () => {
    setEditingItem(null);
    setTanggal(getTodayIso());
    setNomorBukti('');
    setSumber('komite');
    setJumlah(0);
    setKeterangan('');
    setFieldErrors({});
    setFormOpen(true);
  };

  const openEditModal = (item: Pemasukan) => {
    setEditingItem(item);
    setTanggal(item.tanggal.slice(0, 10));
    setNomorBukti(item.nomor_bukti);
    setSumber(item.sumber);
    setJumlah(Math.round(Number(item.jumlah) || 0));
    setKeterangan(item.keterangan || '');
    setFieldErrors({});
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!tanggal) {
      errs.tanggal = 'Tanggal pemasukan wajib diisi.';
    }

    const cleanBukti = nomorBukti.trim();
    if (!cleanBukti) {
      errs.nomorBukti = 'Nomor bukti wajib diisi (contoh: BKM-001/XII/2026).';
    } else {
      const duplicateInPemasukan = pemasukanList.some(
        (p) =>
          p.nomor_bukti.trim().toLowerCase() === cleanBukti.toLowerCase() &&
          (!editingItem || String(p.id) !== String(editingItem.id))
      );
      const duplicateInPengeluaran = pengeluaranList.some(
        (k) => k.nomor_bukti.trim().toLowerCase() === cleanBukti.toLowerCase()
      );
      if (duplicateInPemasukan || duplicateInPengeluaran) {
        errs.nomorBukti = `Nomor bukti "${cleanBukti}" sudah digunakan pada tahun ajaran ${tahunAjaran}.`;
      }
    }

    if (!sumber || (sumber !== 'komite' && sumber !== 'seragam')) {
      errs.sumber = 'Sumber dana wajib dipilih.';
    }

    if (!jumlah || jumlah <= 0) {
      errs.jumlah = 'Jumlah pemasukan wajib lebih dari Rp 0.';
    }

    // Cek apakah pengurangan / pemindahan sumber pemasukan saat edit menyebabkan saldo sumber lama minus
    if (editingItem && Object.keys(errs).length === 0) {
      const oldJumlah = Math.round(Number(editingItem.jumlah) || 0);
      if (editingItem.sumber === sumber && jumlah < oldJumlah) {
        const selisih = oldJumlah - jumlah;
        const saldoSumber =
          sumber === 'komite' ? ringkasan.saldoKomite : ringkasan.saldoSeragam;
        if (saldoSumber - selisih < 0) {
          errs.jumlah = buildInsufficientBalanceMessage(sumber, saldoSumber);
        }
      } else if (editingItem.sumber !== sumber) {
        const saldoLama =
          editingItem.sumber === 'komite' ? ringkasan.saldoKomite : ringkasan.saldoSeragam;
        if (saldoLama - oldJumlah < 0) {
          errs.sumber = `Sumber dana tidak dapat diubah karena dana ${labelSumberDana(
            editingItem.sumber
          )} dari bukti ini sudah terpakai pada pengeluaran.`;
        }
      }
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setSaving(true);
    try {
      await savePemasukan(
        supabase,
        role,
        {
          tahun_ajaran: tahunAjaran,
          tanggal,
          nomor_bukti: cleanBukti,
          sumber,
          jumlah,
          keterangan: keterangan.trim() || null,
        },
        editingItem?.id
      );
      await onDataChanged();
      setFormOpen(false);
      onNotify(
        'success',
        editingItem ? 'Pemasukan berhasil diperbarui' : 'Pemasukan berhasil disimpan',
        `${cleanBukti} · ${labelSumberDana(sumber)} · ${formatRupiah(jumlah)}`
      );
    } catch (err) {
      const msg = translateSupabaseError(err);
      setFieldErrors({ form: msg });
      onNotify('error', 'Gagal menyimpan pemasukan', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePemasukan(supabase, role, deleteTarget.id);
      await onDataChanged();
      onNotify(
        'success',
        'Pemasukan berhasil dihapus',
        `Bukti ${deleteTarget.nomor_bukti} telah dihapus.`
      );
      setDeleteTarget(null);
    } catch (err) {
      const msg = translateSupabaseError(err);
      onNotify('error', 'Penghapusan pemasukan ditolak', msg);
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
            Data Pemasukan
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Pencatatan penerimaan dana Komite dan Seragam secara agregat per setoran
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8]"
          >
            <Plus className="h-4 w-4 text-amber-300" />
            Tambah Pemasukan
          </button>
        )}
      </div>

      {/* Ringkasan Hasil Filter */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-white via-[#f7faff] to-[#eef4ff] px-4 py-3.5 shadow-2xs">
          <p className="text-xs font-medium text-[#0f295c]">Pemasukan Komite (Terfilter)</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-lg font-bold text-[#0b1d3d] tabular-nums">
            {formatRupiah(filteredSummary.komite)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-400/35 bg-gradient-to-br from-white via-[#fafcff] to-[#fdf7e8] px-4 py-3.5 shadow-2xs">
          <p className="text-xs font-medium text-[#0f295c]">Pemasukan Seragam (Terfilter)</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-lg font-bold text-[#0b1d3d] tabular-nums">
            {formatRupiah(filteredSummary.seragam)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-400/50 bg-gradient-to-br from-[#0a1e46] via-[#123270] to-[#081530] px-4 py-3.5 text-white shadow-2xs">
          <p className="text-xs font-medium text-amber-300">Total Pemasukan ({filteredList.length} transaksi)</p>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-lg font-bold text-amber-50 tabular-nums">
            {formatRupiah(filteredSummary.total)}
          </p>
        </div>
      </div>

      {/* Baris Filter & Pencarian */}
      <div className="rounded-xl border border-amber-400/35 bg-gradient-to-r from-white via-[#f8fbff] to-[#fdfaf0] p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari no. bukti / keterangan..."
              aria-label="Cari pemasukan"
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
            aria-label="Filter Sumber Dana"
            value={filterSumber}
            onChange={(e) => setFilterSumber(e.target.value as 'all' | SumberDana)}
            className="rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
          >
            <option value="all">Semua Sumber Dana</option>
            <option value="komite">Komite</option>
            <option value="seragam">Seragam</option>
          </select>

          <select
            aria-label="Urutkan Pemasukan"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[#1d4ed8] focus:outline-none"
          >
            <option value="tanggal_desc">Urut: Tanggal Terbaru</option>
            <option value="tanggal_asc">Urut: Tanggal Terlama</option>
            <option value="jumlah_desc">Urut: Jumlah Terbesar</option>
            <option value="jumlah_asc">Urut: Jumlah Terkecil</option>
            <option value="bukti_asc">Urut: Nomor Bukti (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Tabel Pemasukan */}
      <div className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700">Tidak ada data pemasukan</p>
            <p className="mt-1 text-xs text-slate-500">
              {pemasukanList.length === 0
                ? `Belum ada pemasukan yang dicatat pada Tahun Ajaran ${tahunAjaran}.`
                : 'Tidak ada data yang cocok dengan kata kunci atau filter yang dipilih.'}
            </p>
            {isAdmin && pemasukanList.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-xs font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8]"
              >
                <Plus className="h-3.5 w-3.5 text-amber-300" />
                Catat Pemasukan Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] text-xs font-semibold text-amber-50">
                <tr>
                  <th className="w-12 px-4 py-3">No</th>
                  <th className="px-4 py-3">Tanggal</th>
                  <th className="px-4 py-3">Nomor Bukti</th>
                  <th className="px-4 py-3">Sumber Dana</th>
                  <th className="px-4 py-3">Keterangan</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  {isAdmin && <th className="w-28 px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-900/10">
                {filteredList.map((item, idx) => (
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
                    <td className="px-4 py-3 text-xs font-medium text-slate-800">
                      {labelSumberDana(item.sumber)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {item.keterangan || <span className="text-slate-400">Pemasukan</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold whitespace-nowrap text-[#1d4ed8] tabular-nums">
                      {formatRupiah(item.jumlah)}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Ubah pemasukan"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus pemasukan"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Tambah / Ubah Pemasukan */}
      {isAdmin && (
        <ModalDialog
          open={formOpen}
          title={editingItem ? 'Ubah Data Pemasukan' : 'Tambah Pemasukan Baru'}
          subtitle={`Tahun Ajaran ${tahunAjaran}`}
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
                <label htmlFor="in-tanggal" className="block text-xs font-medium text-slate-700">
                  Tanggal <span className="text-red-600">*</span>
                </label>
                <input
                  id="in-tanggal"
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
                <label htmlFor="in-bukti" className="block text-xs font-medium text-slate-700">
                  Nomor Bukti <span className="text-red-600">*</span>
                </label>
                <input
                  id="in-bukti"
                  type="text"
                  value={nomorBukti}
                  onChange={(e) => setNomorBukti(e.target.value)}
                  placeholder="BKM-001/XII/2026"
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

            <div>
              <label htmlFor="in-sumber" className="block text-xs font-medium text-slate-700">
                Sumber Dana <span className="text-red-600">*</span>
              </label>
              <select
                id="in-sumber"
                value={sumber}
                onChange={(e) => setSumber(e.target.value as SumberDana)}
                className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                  fieldErrors.sumber
                    ? 'border-red-400 focus:border-red-500'
                    : 'border-blue-950/20 focus:border-[#1d4ed8]'
                }`}
              >
                <option value="komite">Komite</option>
                <option value="seragam">Seragam</option>
              </select>
              {fieldErrors.sumber && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.sumber}</p>
              )}
            </div>

            <div>
              <label htmlFor="in-jumlah" className="block text-xs font-medium text-slate-700">
                Jumlah Penerimaan <span className="text-red-600">*</span>
              </label>
              <div className="mt-1.5">
                <RupiahInput
                  id="in-jumlah"
                  value={jumlah}
                  onChange={setJumlah}
                  placeholder="5.000.000"
                  error={fieldErrors.jumlah}
                />
              </div>
            </div>

            <div>
              <label htmlFor="in-keterangan" className="block text-xs font-medium text-slate-700">
                Keterangan (Opsional)
              </label>
              <textarea
                id="in-keterangan"
                rows={2}
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Contoh: Setoran tahap 1 dari bendahara kelas"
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
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-sm font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin text-amber-300" />}
                {saving ? 'Menyimpan...' : 'Simpan Pemasukan'}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi Pemasukan?"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus pemasukan nomor bukti ${deleteTarget.nomor_bukti} (${labelSumberDana(
                deleteTarget.sumber
              )}) sebesar ${formatRupiah(deleteTarget.jumlah)}? Saldo sumber dana akan dihitung ulang secara otomatis.`
            : ''
        }
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
