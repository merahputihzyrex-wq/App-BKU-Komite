'use client';

import React, { useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { Anggaran, Kategori, Pengeluaran, UserRole } from '@/lib/types';
import { formatRupiah } from '@/lib/format';
import { deleteKategori, saveAnggaranTahun, saveKategori } from '@/lib/services';
import { translateSupabaseError } from '@/lib/errors';
import { ConfirmDialog, ModalDialog, RupiahInput } from './ui-primitives';

export function KategoriAnggaranView({
  supabase,
  role,
  tahunAjaran,
  tahunAjaranOptions,
  onChangeTahunAjaran,
  kategoriList,
  anggaranList,
  pengeluaranList,
  usedKategoriIds,
  onDataChanged,
  onNotify,
}: {
  supabase: SupabaseClient;
  role: UserRole;
  tahunAjaran: string;
  tahunAjaranOptions: string[];
  onChangeTahunAjaran: (ta: string) => void;
  kategoriList: Kategori[];
  anggaranList: Anggaran[];
  pengeluaranList: Pengeluaran[];
  usedKategoriIds: Set<string>;
  onDataChanged: () => Promise<void>;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}) {
  // State Modal Kategori
  const [katModalOpen, setKatModalOpen] = useState(false);
  const [editingKat, setEditingKat] = useState<Kategori | null>(null);
  const [kode, setKode] = useState('');
  const [nama, setNama] = useState('');
  const [aktif, setAktif] = useState(true);
  const [katErrors, setKatErrors] = useState<Record<string, string>>({});
  const [savingKat, setSavingKat] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // State Hapus Kategori (hanya kategori yang belum pernah dipakai pengeluaran)
  const [deleteTarget, setDeleteTarget] = useState<Kategori | null>(null);
  const [deletingKat, setDeletingKat] = useState(false);

  // State Anggaran per Kategori (overlay perubahan di atas data tersimpan)
  const [editedAnggaran, setEditedAnggaran] = useState<Record<string, number>>({});
  const [savingAnggaran, setSavingAnggaran] = useState(false);

  const draftAnggaran = useMemo(() => {
    const next: Record<string, number> = {};
    for (const k of kategoriList) {
      const key = String(k.id);
      if (editedAnggaran[key] !== undefined) {
        next[key] = editedAnggaran[key];
      } else {
        const found = anggaranList.find((a) => String(a.kategori_id) === key);
        next[key] = found ? Math.max(0, Math.round(Number(found.jumlah) || 0)) : 0;
      }
    }
    return next;
  }, [kategoriList, anggaranList, editedAnggaran]);

  const realisasiPerKategori = useMemo(() => {
    const m = new Map<string, number>();
    for (const k of pengeluaranList) {
      const key = String(k.kategori_id);
      m.set(key, (m.get(key) || 0) + Math.round(Number(k.jumlah) || 0));
    }
    return m;
  }, [pengeluaranList]);

  const sortedKategori = useMemo(
    () =>
      [...kategoriList].sort((a, b) => a.kode.localeCompare(b.kode, 'id', { numeric: true })),
    [kategoriList]
  );

  const totalDraftAnggaran = useMemo(
    () => Object.values(draftAnggaran).reduce((acc, v) => acc + (Number(v) || 0), 0),
    [draftAnggaran]
  );

  const openCreateKat = () => {
    setEditingKat(null);
    setKode('');
    setNama('');
    setAktif(true);
    setKatErrors({});
    setKatModalOpen(true);
  };

  const openEditKat = (kat: Kategori) => {
    setEditingKat(kat);
    setKode(kat.kode);
    setNama(kat.nama);
    setAktif(kat.aktif);
    setKatErrors({});
    setKatModalOpen(true);
  };

  const handleSaveKategori = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    const cleanKode = kode.trim();
    const cleanNama = nama.trim();

    if (!cleanKode) {
      errs.kode = 'Kode kategori wajib diisi (contoh: 5.8).';
    } else {
      const dup = kategoriList.some(
        (k) =>
          k.kode.trim().toLowerCase() === cleanKode.toLowerCase() &&
          (!editingKat || String(k.id) !== String(editingKat.id))
      );
      if (dup) {
        errs.kode = `Kode kategori "${cleanKode}" sudah terdaftar.`;
      }
    }

    if (!cleanNama) {
      errs.nama = 'Nama kategori wajib diisi.';
    }

    if (Object.keys(errs).length > 0) {
      setKatErrors(errs);
      return;
    }

    setKatErrors({});
    setSavingKat(true);
    try {
      await saveKategori(
        supabase,
        role,
        { kode: cleanKode, nama: cleanNama, aktif },
        editingKat?.id
      );
      await onDataChanged();
      setKatModalOpen(false);
      onNotify(
        'success',
        editingKat ? 'Kategori berhasil diperbarui' : 'Kategori baru berhasil ditambahkan',
        `${cleanKode} - ${cleanNama}`
      );
    } catch (err) {
      const msg = translateSupabaseError(err);
      setKatErrors({ form: msg });
      onNotify('error', 'Gagal menyimpan kategori', msg);
    } finally {
      setSavingKat(false);
    }
  };

  const handleToggleAktif = async (kat: Kategori) => {
    setTogglingId(String(kat.id));
    try {
      await saveKategori(
        supabase,
        role,
        { kode: kat.kode, nama: kat.nama, aktif: !kat.aktif },
        kat.id
      );
      await onDataChanged();
      onNotify(
        'success',
        kat.aktif ? 'Kategori dinonaktifkan' : 'Kategori diaktifkan kembali',
        `${kat.kode} - ${kat.nama}`
      );
    } catch (err) {
      onNotify('error', 'Gagal mengubah status kategori', translateSupabaseError(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleConfirmDeleteKat = async () => {
    if (!deleteTarget) return;
    setDeletingKat(true);
    try {
      await deleteKategori(supabase, role, deleteTarget.id);
      await onDataChanged();
      onNotify(
        'success',
        'Kategori berhasil dihapus',
        `${deleteTarget.kode} - ${deleteTarget.nama}`
      );
      setDeleteTarget(null);
    } catch (err) {
      onNotify('error', 'Kategori tidak dapat dihapus', translateSupabaseError(err));
      setDeleteTarget(null);
    } finally {
      setDeletingKat(false);
    }
  };

  const handleSaveAllAnggaran = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAnggaran(true);
    try {
      const items = sortedKategori.map((k) => ({
        kategori_id: k.id,
        jumlah: Math.max(0, Math.round(Number(draftAnggaran[String(k.id)]) || 0)),
      }));
      await saveAnggaranTahun(supabase, role, tahunAjaran, items);
      await onDataChanged();
      setEditedAnggaran({});
      onNotify(
        'success',
        'Anggaran RKAS/RAPBK berhasil disimpan',
        `Tahun Ajaran ${tahunAjaran} · Total ${formatRupiah(totalDraftAnggaran)}`
      );
    } catch (err) {
      onNotify('error', 'Gagal menyimpan anggaran', translateSupabaseError(err));
    } finally {
      setSavingAnggaran(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
          Kategori dan Anggaran
        </h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Kelola kode kategori belanja komite dan pagu anggaran RKAS/RAPBK per tahun ajaran
        </p>
      </div>

      {/* Bagian 1: Master Kategori */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-amber-50">Daftar Kategori Pengeluaran</h2>
            <p className="text-xs text-blue-200/85">
              Kategori yang sudah pernah dipakai pada transaksi pengeluaran hanya dapat dinonaktifkan,
              tidak boleh dihapus.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateKat}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400/20 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-amber-50 ring-1 ring-amber-300/50 hover:bg-amber-400/30"
          >
            <Plus className="h-3.5 w-3.5 text-amber-300" />
            Tambah Kategori
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="border-b border-blue-900/10 bg-[#eaf1fb] text-xs font-semibold text-[#0f295c]">
              <tr>
                <th className="w-24 px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Kategori</th>
                <th className="w-32 px-4 py-3">Status</th>
                <th className="w-40 px-4 py-3">Penggunaan</th>
                <th className="w-44 px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedKategori.map((kat) => {
                const isUsed = usedKategoriIds.has(String(kat.id));
                const isToggling = togglingId === String(kat.id);
                return (
                  <tr key={String(kat.id)} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-900">
                      {kat.kode}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">{kat.nama}</td>
                    <td className="px-4 py-3 text-xs">
                      {kat.aktif ? (
                        <span className="font-semibold text-emerald-700">Aktif</span>
                      ) : (
                        <span className="font-medium text-slate-400">Nonaktif</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {isUsed ? 'Sudah dipakai transaksi' : 'Belum dipakai'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleAktif(kat)}
                          className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          {isToggling
                            ? 'Memproses...'
                            : kat.aktif
                              ? 'Nonaktifkan'
                              : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditKat(kat)}
                          title="Ubah kategori"
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {!isUsed && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(kat)}
                            title="Hapus kategori"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bagian 2: Anggaran per Kategori (RKAS/RAPBK) */}
      <section className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        <form onSubmit={handleSaveAllAnggaran}>
          <div className="flex flex-col justify-between gap-3 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] px-5 py-4 text-white sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-amber-50">
                Pagu Anggaran per Kategori (RKAS / RAPBK)
              </h2>
              <p className="text-xs text-blue-200/85">
                Tentukan alokasi anggaran untuk setiap kategori pada tahun ajaran terpilih (minimal Rp 0)
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Pilih Tahun Ajaran Anggaran"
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
              <button
                type="submit"
                disabled={savingAnggaran}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400/20 px-4 py-2 text-xs font-semibold whitespace-nowrap text-amber-50 ring-1 ring-amber-300/50 hover:bg-amber-400/30 disabled:opacity-60"
              >
                {savingAnggaran ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-300" />
                ) : (
                  <Save className="h-3.5 w-3.5 text-amber-300" />
                )}
                {savingAnggaran ? 'Menyimpan...' : 'Simpan Anggaran'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-blue-900/10 bg-[#eaf1fb] text-xs font-semibold text-[#0f295c]">
                <tr>
                  <th className="w-20 px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Kategori</th>
                  <th className="w-64 px-4 py-3">Anggaran (Rp)</th>
                  <th className="w-40 px-4 py-3 text-right">Realisasi TA Ini</th>
                  <th className="w-40 px-4 py-3 text-right">Sisa Pagu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedKategori.map((kat) => {
                  const key = String(kat.id);
                  const pagu = draftAnggaran[key] || 0;
                  const realisasi = realisasiPerKategori.get(key) || 0;
                  const sisa = pagu - realisasi;
                  return (
                    <tr key={key} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-semibold text-slate-800">
                        {kat.kode}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-slate-900">{kat.nama}</span>
                        {!kat.aktif && (
                          <span className="ml-2 text-xs text-slate-400">(Nonaktif)</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <RupiahInput
                          value={pagu}
                          onChange={(val) =>
                            setEditedAnggaran((prev) => ({
                              ...prev,
                              [key]: Math.max(0, val),
                            }))
                          }
                          placeholder="0"
                        />
                      </td>
                      <td className="px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs text-slate-700 tabular-nums">
                        {formatRupiah(realisasi)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-[family-name:var(--font-mono)] text-xs font-semibold tabular-nums ${
                          sisa < 0 ? 'text-red-600' : 'text-slate-800'
                        }`}
                      >
                        {formatRupiah(sisa)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="border-t border-blue-900/15 bg-gradient-to-r from-[#eaf1fb] to-[#fdf6e2] font-semibold text-[#0b1d3d]">
                <tr>
                  <td colSpan={2} className="px-4 py-3 text-right text-xs">
                    Total Pagu Anggaran ({tahunAjaran})
                  </td>
                  <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-sm font-bold text-[#0f295c] tabular-nums">
                    {formatRupiah(totalDraftAnggaran)}
                  </td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            </table>
          </div>
        </form>
      </section>

      {/* Modal Tambah / Ubah Kategori */}
      <ModalDialog
        open={katModalOpen}
        title={editingKat ? 'Ubah Kategori Pengeluaran' : 'Tambah Kategori Pengeluaran'}
        onClose={() => !savingKat && setKatModalOpen(false)}
      >
        <form onSubmit={handleSaveKategori} noValidate className="space-y-4">
          {katErrors.form && (
            <div className="rounded-lg border border-red-200 bg-red-50/70 px-3.5 py-2.5 text-xs text-red-700">
              {katErrors.form}
            </div>
          )}

          <div>
            <label htmlFor="kat-kode" className="block text-xs font-medium text-slate-700">
              Kode Kategori <span className="text-red-600">*</span>
            </label>
            <input
              id="kat-kode"
              type="text"
              value={kode}
              onChange={(e) => setKode(e.target.value)}
              placeholder="Contoh: 5.8"
              className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 font-[family-name:var(--font-mono)] text-sm text-slate-900 focus:outline-none ${
                katErrors.kode
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-blue-950/20 focus:border-[#1d4ed8]'
              }`}
            />
            {katErrors.kode && <p className="mt-1 text-xs text-red-600">{katErrors.kode}</p>}
          </div>

          <div>
            <label htmlFor="kat-nama" className="block text-xs font-medium text-slate-700">
              Nama Kategori <span className="text-red-600">*</span>
            </label>
            <input
              id="kat-nama"
              type="text"
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Pengembangan Sarana Bengkel Praktik"
              className={`mt-1.5 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none ${
                katErrors.nama
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-blue-950/20 focus:border-[#1d4ed8]'
              }`}
            />
            {katErrors.nama && <p className="mt-1 text-xs text-red-600">{katErrors.nama}</p>}
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={aktif}
              onChange={(e) => setAktif(e.target.checked)}
              className="h-4 w-4 rounded border-blue-950/25 text-[#163a82] focus:ring-[#1d4ed8]"
            />
            Kategori aktif (muncul pada pilihan form pengeluaran)
          </label>

          <div className="flex items-center justify-end gap-2.5 border-t border-blue-900/10 pt-4">
            <button
              type="button"
              disabled={savingKat}
              onClick={() => setKatModalOpen(false)}
              className="rounded-lg border border-blue-950/20 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-blue-50/60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingKat}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#0c214a] to-[#173d87] px-4 py-2 text-sm font-semibold text-amber-50 ring-1 ring-amber-400/45 hover:from-[#12306b] hover:to-[#1f4ea8] disabled:opacity-60"
            >
              {savingKat && <Loader2 className="h-4 w-4 animate-spin text-amber-300" />}
              Simpan Kategori
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus Kategori?"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus kategori ${deleteTarget.kode} - ${deleteTarget.nama}?`
            : ''
        }
        loading={deletingKat}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteKat}
      />
    </div>
  );
}
