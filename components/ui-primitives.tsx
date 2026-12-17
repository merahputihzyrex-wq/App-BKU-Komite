'use client';

import React, { useEffect } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X } from 'lucide-react';
import { ToastMessage } from '@/lib/types';
import { formatRibuan, parseRibuan } from '@/lib/format';

export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="no-print fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((t) => {
        const isError = t.type === 'error';
        const isSuccess = t.type === 'success';
        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-lg backdrop-blur-md transition-opacity ${
              isError
                ? 'border-red-200 bg-white/95 text-slate-900'
                : isSuccess
                  ? 'border-amber-300/70 bg-gradient-to-br from-white via-[#f8fbff] to-[#fffbeb] text-slate-900'
                  : 'border-blue-200/80 bg-gradient-to-br from-white to-[#f2f7ff] text-slate-900'
            }`}
          >
            {isError ? (
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            ) : isSuccess ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#163a82]" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#0b1d3d]">{t.title}</p>
              {t.description && (
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Tutup notifikasi"
              className="rounded p-1 text-slate-400 hover:bg-blue-50 hover:text-[#0f295c]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function ModalDialog({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="no-print fixed inset-0 z-40 flex items-center justify-center bg-[#061229]/60 p-4 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        className={`flex max-h-[90vh] w-full ${maxWidth} flex-col overflow-hidden rounded-xl border border-amber-400/40 bg-gradient-to-b from-white via-[#f9fbff] to-[#fdfaf0] shadow-2xl backdrop-blur-xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-amber-400/30 bg-gradient-to-r from-[#0c214a] via-[#133370] to-[#0e2657] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-amber-50">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-amber-200/85">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="rounded-lg p-1.5 text-blue-200/85 transition-colors hover:bg-white/10 hover:text-amber-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Ya, Hapus',
  cancelLabel = 'Batal',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) return null;

  return (
    <ModalDialog open={open} title={title} onClose={loading ? () => {} : onCancel} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-slate-600">{description}</p>
      <div className="mt-6 flex items-center justify-end gap-2.5">
        <button
          type="button"
          disabled={loading}
          onClick={onCancel}
          className="rounded-lg border border-blue-950/15 bg-white px-4 py-2 text-sm font-medium whitespace-nowrap text-slate-700 hover:bg-blue-50/60 disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          disabled={loading}
          onClick={onConfirm}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap text-white transition-colors disabled:opacity-50 ${
            variant === 'danger'
              ? 'bg-red-600 hover:bg-red-700'
              : 'bg-gradient-to-r from-[#0e2759] to-[#19418f] ring-1 ring-amber-400/40 hover:from-[#133270] hover:to-[#204fa8]'
          }`}
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" />}
          {confirmLabel}
        </button>
      </div>
    </ModalDialog>
  );
}

export function RupiahInput({
  id,
  value,
  onChange,
  placeholder = '0',
  disabled = false,
  error,
}: {
  id?: string;
  value: number;
  onChange: (val: number) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
}) {
  const displayValue = value === 0 ? '' : formatRibuan(value);

  return (
    <div>
      <div
        className={`flex items-center rounded-lg border bg-white transition-colors focus-within:ring-2 ${
          error
            ? 'border-red-400 focus-within:border-red-500 focus-within:ring-red-500/20'
            : 'border-blue-950/20 focus-within:border-[#1d4ed8] focus-within:ring-[#1d4ed8]/20'
        } ${disabled ? 'bg-slate-100 opacity-70' : ''}`}
      >
        <span className="pl-3.5 text-sm font-medium text-[#163a82]/80 select-none">Rp</span>
        <input
          id={id}
          type="text"
          inputMode="numeric"
          disabled={disabled}
          value={displayValue}
          placeholder={placeholder}
          onChange={(e) => {
            const parsed = parseRibuan(e.target.value);
            onChange(parsed);
          }}
          className="w-full bg-transparent px-2.5 py-2 font-[family-name:var(--font-mono)] text-sm text-slate-900 tabular-nums focus:outline-none"
        />
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-2.5 p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 w-full animate-pulse rounded-md bg-blue-900/[0.06]"
        />
      ))}
    </div>
  );
}
