'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, RefreshCw } from 'lucide-react';
import { SupabaseClient } from '@supabase/supabase-js';
import { LogAktivitas, UserRole } from '@/lib/types';
import { fetchLogAktivitas } from '@/lib/services';
import { translateSupabaseError } from '@/lib/errors';
import { formatRupiah, formatWaktuIndonesia } from '@/lib/format';
import { ModalDialog, TableSkeleton } from './ui-primitives';

const DAFTAR_TABEL = [
  'pemasukan',
  'pengeluaran',
  'saldo_awal',
  'kategori',
  'anggaran',
  'pengaturan',
];

export function LogAktivitasView({
  supabase,
  role,
  onNotify,
}: {
  supabase: SupabaseClient;
  role: UserRole;
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}) {
  const [logs, setLogs] = useState<LogAktivitas[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTabel, setFilterTabel] = useState('all');
  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [detailLog, setDetailLog] = useState<LogAktivitas | null>(null);

  const handleManualReload = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await fetchLogAktivitas(supabase, role);
      setLogs(rows);
    } catch (err) {
      onNotify('error', 'Gagal memuat log aktivitas', translateSupabaseError(err));
    } finally {
      setLoading(false);
    }
  }, [supabase, role, onNotify]);

  useEffect(() => {
    let active = true;
    fetchLogAktivitas(supabase, role)
      .then((rows) => {
        if (!active) return;
        setLogs(rows);
      })
      .catch((err) => {
        if (!active) return;
        onNotify('error', 'Gagal memuat log aktivitas', translateSupabaseError(err));
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabase, role, onNotify]);

  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (filterTabel !== 'all' && item.tabel.toLowerCase() !== filterTabel) {
        return false;
      }
      const tgl = (item.waktu || '').slice(0, 10);
      if (tanggalMulai && tgl < tanggalMulai) return false;
      if (tanggalSelesai && tgl > tanggalSelesai) return false;
      return true;
    });
  }, [logs, filterTabel, tanggalMulai, tanggalSelesai]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[#0b1d3d] sm:text-2xl">
            Log Aktivitas Sistem
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Rekam jejak otomatis perubahan data database (hanya dapat dibaca oleh Admin)
          </p>
        </div>
        <button
          type="button"
          onClick={handleManualReload}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-blue-950/20 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#0f295c] hover:bg-blue-50/60 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-amber-600 ${loading ? 'animate-spin' : ''}`} />
          Muat Ulang Log
        </button>
      </div>

      {/* Filter Tanggal & Tabel */}
      <div className="rounded-xl border border-amber-400/35 bg-gradient-to-r from-white via-[#f8fbff] to-[#fdfaf0] p-4 shadow-2xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="log-tabel" className="block text-xs font-medium text-slate-600">
              Tabel Database
            </label>
            <select
              id="log-tabel"
              value={filterTabel}
              onChange={(e) => setFilterTabel(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            >
              <option value="all">Semua Tabel</option>
              {DAFTAR_TABEL.map((tb) => (
                <option key={tb} value={tb}>
                  {tb}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="log-start" className="block text-xs font-medium text-slate-600">
              Dari Tanggal
            </label>
            <input
              id="log-start"
              type="date"
              value={tanggalMulai}
              onChange={(e) => setTanggalMulai(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="log-end" className="block text-xs font-medium text-slate-600">
              Sampai Tanggal
            </label>
            <input
              id="log-end"
              type="date"
              value={tanggalSelesai}
              onChange={(e) => setTanggalSelesai(e.target.value)}
              className="mt-1 w-full rounded-lg border border-blue-950/20 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1d4ed8] focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Tabel Log */}
      <div className="overflow-hidden rounded-xl border border-amber-400/35 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf1] shadow-2xs">
        {loading ? (
          <TableSkeleton rows={6} />
        ) : filteredLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada catatan aktivitas yang sesuai dengan filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#143676] to-[#0e2657] text-xs font-semibold text-amber-50">
                <tr>
                  <th className="w-44 px-4 py-3">Waktu</th>
                  <th className="w-36 px-4 py-3">Pengguna</th>
                  <th className="w-28 px-4 py-3">Tabel</th>
                  <th className="w-24 px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Ringkasan Perubahan</th>
                  <th className="w-20 px-4 py-3 text-right">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-900/10">
                {filteredLogs.map((log) => (
                  <tr key={String(log.id)} className="hover:bg-blue-50/50">
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                      {formatWaktuIndonesia(log.waktu)}
                    </td>
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs text-slate-700">
                      {log.user_id ? `${log.user_id.slice(0, 8)}...` : 'Sistem'}
                    </td>
                    <td className="px-4 py-3 font-[family-name:var(--font-mono)] text-xs font-medium text-[#0f295c]">
                      {log.tabel}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      {formatLabelAksi(log.aksi)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {buildLogSummary(log)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailLog(log)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#163a82] hover:underline"
                      >
                        <Eye className="h-3.5 w-3.5 text-amber-600" />
                        Lihat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Detail JSON Log */}
      <ModalDialog
        open={Boolean(detailLog)}
        title="Rincian Perubahan Data"
        subtitle={
          detailLog
            ? `${formatWaktuIndonesia(detailLog.waktu)} · Tabel ${detailLog.tabel} (${detailLog.aksi})`
            : ''
        }
        maxWidth="max-w-2xl"
        onClose={() => setDetailLog(null)}
      >
        {detailLog && (
          <div className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-slate-700">ID Pengguna:</p>
              <p className="mt-0.5 font-[family-name:var(--font-mono)] text-slate-900">
                {detailLog.user_id || 'Sistem / Trigger'}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 font-semibold text-slate-700">Data Lama</p>
                <pre className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-[family-name:var(--font-mono)] text-[11px] text-slate-800">
                  {detailLog.data_lama
                    ? JSON.stringify(detailLog.data_lama, null, 2)
                    : 'Tidak ada (data baru)'}
                </pre>
              </div>
              <div>
                <p className="mb-1.5 font-semibold text-slate-700">Data Baru</p>
                <pre className="max-h-64 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-[family-name:var(--font-mono)] text-[11px] text-slate-800">
                  {detailLog.data_baru
                    ? JSON.stringify(detailLog.data_baru, null, 2)
                    : 'Tidak ada (data dihapus)'}
                </pre>
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}

function formatLabelAksi(aksi: string) {
  const up = (aksi || '').toUpperCase();
  if (up === 'INSERT') return <span className="text-emerald-700">Tambah</span>;
  if (up === 'UPDATE') return <span className="text-amber-700">Ubah</span>;
  if (up === 'DELETE') return <span className="text-red-600">Hapus</span>;
  return <span className="text-slate-700">{aksi}</span>;
}

function buildLogSummary(log: LogAktivitas): string {
  const src = log.data_baru || log.data_lama || {};
  const parts: string[] = [];

  if (src.nomor_bukti) parts.push(`Bukti: ${String(src.nomor_bukti)}`);
  if (src.kode && src.nama) parts.push(`${String(src.kode)} - ${String(src.nama)}`);
  else if (src.nama_sekolah) parts.push(String(src.nama_sekolah));
  if (src.sumber) parts.push(`Sumber: ${String(src.sumber)}`);
  if (src.uraian) parts.push(String(src.uraian));
  else if (src.keterangan) parts.push(String(src.keterangan));

  if (typeof src.jumlah === 'number' || (typeof src.jumlah === 'string' && src.jumlah !== '')) {
    const oldJml = log.data_lama?.jumlah;
    const newJml = log.data_baru?.jumlah;
    if (
      log.aksi?.toUpperCase() === 'UPDATE' &&
      oldJml !== undefined &&
      newJml !== undefined &&
      Number(oldJml) !== Number(newJml)
    ) {
      parts.push(`${formatRupiah(Number(oldJml))} → ${formatRupiah(Number(newJml))}`);
    } else {
      parts.push(formatRupiah(Number(src.jumlah)));
    }
  }

  if (parts.length === 0) {
    return `Perubahan pada tabel ${log.tabel}`;
  }
  return parts.join(' · ');
}
