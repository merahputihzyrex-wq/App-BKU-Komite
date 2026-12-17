import { jsPDF } from 'jspdf';
import autoTable, { CellDef, RowInput, UserOptions } from 'jspdf-autotable';
import { BkuResult, Kategori, Pengaturan, RekapKategoriItem } from './types';
import {
  formatRupiah,
  formatTanggalIndonesia,
  labelSumberDana,
  terbilangRupiah,
} from './format';
import { groupPengeluaranByKategori } from './export-lpj';

type RgbColor = [number, number, number];

const COLOR_NAVY: RgbColor = [12, 33, 74];
const COLOR_NAVY_DARK: RgbColor = [11, 25, 44];
const COLOR_GOLD_ACCENT: RgbColor = [180, 130, 20];
const COLOR_HEAD_FILL: RgbColor = [15, 41, 92];
const COLOR_SUBTOTAL_FILL: RgbColor = [238, 243, 251];
const COLOR_FOOT_FILL: RgbColor = [251, 245, 226];
const COLOR_BORDER: RgbColor = [185, 196, 212];
const COLOR_MUTED: RgbColor = [90, 102, 121];

export interface BkuPdfExportParams {
  pengaturan: Pengaturan;
  logoSignedUrl: string | null;
  tahunAjaran: string;
  bku: BkuResult;
  kota?: string;
  tanggalLaporan?: string;
}

export interface LpjPdfExportParams {
  pengaturan: Pengaturan;
  logoSignedUrl: string | null;
  tahunAjaran: string;
  bku: BkuResult;
  rekapKategori: RekapKategoriItem[];
  kategoriList: Kategori[];
  kota: string;
  tanggalLaporan: string;
}

function sanitizeFileSegment(raw: string): string {
  return (
    raw
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'Periode'
  );
}

/**
 * Konversi URL logo (Data URL / Signed HTTPS URL / SVG / WebP / PNG / JPG)
 * menjadi PNG Data URL beresolusi tinggi dengan rasio terjaga (object-contain)
 * agar selalu kompatibel dengan jsPDF.addImage.
 */
async function resolveLogoPngDataUrl(logoUrl: string | null): Promise<string | null> {
  if (!logoUrl || typeof window === 'undefined') return null;

  let objectUrlToRevoke: string | null = null;
  try {
    let imgSrc = logoUrl;

    if (logoUrl.startsWith('http://') || logoUrl.startsWith('https://')) {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 6000);
      try {
        const res = await fetch(logoUrl, { signal: controller.signal });
        if (!res.ok) return null;
        const blob = await res.blob();
        objectUrlToRevoke = URL.createObjectURL(blob);
        imgSrc = objectUrlToRevoke;
      } finally {
        window.clearTimeout(timer);
      }
    }

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar logo'));
      el.src = imgSrc;
    });

    const size = 280;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    const natW = img.naturalWidth || size;
    const natH = img.naturalHeight || size;
    const scale = Math.min(size / natW, size / natH);
    const drawW = natW * scale;
    const drawH = natH * scale;
    const offsetX = (size - drawW) / 2;
    const offsetY = (size - drawH) / 2;

    ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  } finally {
    if (objectUrlToRevoke) {
      URL.revokeObjectURL(objectUrlToRevoke);
    }
  }
}

/**
 * Gambar lambang vektor resmi SMK Ma'arif 1 Sendang Agung apabila logo gambar belum diunggah.
 */
function drawFallbackSchoolEmblem(doc: jsPDF, x: number, y: number, size: number): void {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const rOuter = size * 0.47;
  const rInner = size * 0.39;

  doc.setFillColor(...COLOR_NAVY);
  doc.setDrawColor(...COLOR_GOLD_ACCENT);
  doc.setLineWidth(0.55);
  doc.circle(cx, cy, rOuter, 'FD');

  doc.setDrawColor(245, 208, 97);
  doc.setLineWidth(0.28);
  doc.circle(cx, cy, rInner, 'S');

  doc.setTextColor(253, 230, 138);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.2);
  doc.text('SMK', cx, cy - 2.3, { align: 'center' });

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(5.3);
  doc.text("MA'ARIF 1", cx, cy + 0.8, { align: 'center' });

  doc.setTextColor(253, 224, 71);
  doc.setFontSize(4.4);
  doc.text('KOMITE', cx, cy + 3.6, { align: 'center' });
}

/**
 * Gambar Kop Resmi SMK Ma'arif 1 Sendang Agung di bagian atas dokumen PDF.
 * Mengembalikan koordinat Y berikutnya setelah garis ganda kop surat.
 */
function drawKopResmi(
  doc: jsPDF,
  pengaturan: Pengaturan,
  logoPngDataUrl: string | null,
  marginX: number,
  startY: number
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const logoSize = 21;
  const logoX = marginX + 1;
  const logoY = startY;

  if (logoPngDataUrl) {
    try {
      doc.addImage(logoPngDataUrl, 'PNG', logoX, logoY, logoSize, logoSize);
    } catch {
      drawFallbackSchoolEmblem(doc, logoX, logoY, logoSize);
    }
  } else {
    drawFallbackSchoolEmblem(doc, logoX, logoY, logoSize);
  }

  const maxHeaderTextWidth = pageWidth - marginX * 2 - (logoSize + 10) * 2;
  const namaSekolah = (pengaturan.nama_sekolah || "SMK Ma'arif 1 Sendang Agung")
    .trim()
    .toUpperCase();
  const namaOrganisasi = (pengaturan.nama_organisasi || 'Komite Sekolah').trim().toUpperCase();

  // Baris 1: Naungan Lembaga Pendidikan Ma'arif NU
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...COLOR_NAVY);
  doc.text('LEMBAGA PENDIDIKAN MA’ARIF NAHDLATUL ULAMA', centerX, startY + 3.8, {
    align: 'center',
    maxWidth: maxHeaderTextWidth,
  });

  // Baris 2: Nama Sekolah Utama (SMK MA'ARIF 1 SENDANG AGUNG)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(...COLOR_NAVY_DARK);
  doc.text(namaSekolah, centerX, startY + 9.8, {
    align: 'center',
    maxWidth: maxHeaderTextWidth,
  });

  // Baris 3: Nama Organisasi / Komite Sekolah
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...COLOR_GOLD_ACCENT);
  doc.text(namaOrganisasi, centerX, startY + 14.8, {
    align: 'center',
    maxWidth: maxHeaderTextWidth,
  });

  // Baris 4: Alamat / Kedudukan Resmi
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR_MUTED);
  doc.text(
    'Kecamatan Sendang Agung, Kabupaten Lampung Tengah, Provinsi Lampung',
    centerX,
    startY + 19.2,
    {
      align: 'center',
      maxWidth: maxHeaderTextWidth,
    }
  );

  // Garis Ganda Kop Resmi (Tebal di atas, tipis aksen emas-biru di bawah)
  const ruleY = startY + 23.2;
  doc.setDrawColor(...COLOR_NAVY_DARK);
  doc.setLineWidth(0.85);
  doc.line(marginX, ruleY, pageWidth - marginX, ruleY);

  doc.setDrawColor(...COLOR_GOLD_ACCENT);
  doc.setLineWidth(0.3);
  doc.line(marginX, ruleY + 1.0, pageWidth - marginX, ruleY + 1.0);

  return ruleY + 6.5;
}

function runTable(doc: jsPDF, options: UserOptions): number {
  let trackedY = typeof options.startY === 'number' ? options.startY : 20;
  autoTable(doc, {
    ...options,
    didDrawPage: (data) => {
      if (data.cursor) {
        trackedY = data.cursor.y;
      }
      options.didDrawPage?.(data);
    },
  });
  const docWithPlugin = doc as unknown as { lastAutoTable?: { finalY?: number } };
  return docWithPlugin.lastAutoTable?.finalY ?? trackedY;
}

function addDocumentFooters(doc: jsPDF, leftLabel: string): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(210, 218, 230);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 11.5, pageWidth - marginX, pageHeight - 11.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(leftLabel, marginX, pageHeight - 7.5);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, pageHeight - 7.5, {
      align: 'right',
    });
  }
}

function ensureVerticalSpace(doc: jsPDF, currentY: number, neededHeight: number, topY = 16): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + neededHeight > pageHeight - 16) {
    doc.addPage();
    return topY;
  }
  return currentY;
}

function drawSectionHeading(doc: jsPDF, title: string, marginX: number, currentY: number): number {
  const nextY = ensureVerticalSpace(doc, currentY, 22, 16);
  doc.setFillColor(...COLOR_NAVY);
  doc.rect(marginX, nextY - 3.3, 1.8, 4.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLOR_NAVY_DARK);
  doc.text(title, marginX + 3.6, nextY);
  return nextY + 2.8;
}

function drawTerbilangBox(
  doc: jsPDF,
  marginX: number,
  usableWidth: number,
  currentY: number,
  saldoAkhirTotal: number
): number {
  const kalimat = `"${terbilangRupiah(saldoAkhirTotal)}"`;
  const prefix = 'Saldo Akhir Total Terbilang: ';
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.3);
  const wrapped = doc.splitTextToSize(`${prefix}${kalimat}`, usableWidth - 8);
  const boxHeight = Math.max(8.5, wrapped.length * 4.2 + 4.2);

  const y = ensureVerticalSpace(doc, currentY, boxHeight + 4, 16);

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(...COLOR_BORDER);
  doc.setLineWidth(0.25);
  doc.roundedRect(marginX, y, usableWidth, boxHeight, 1.2, 1.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...COLOR_NAVY_DARK);
  const prefixWidth = doc.getTextWidth(prefix);

  if (wrapped.length <= 1) {
    doc.text(prefix, marginX + 3.5, y + 5.5);
    doc.setFont('helvetica', 'italic');
    doc.text(kalimat, marginX + 3.5 + prefixWidth, y + 5.5);
  } else {
    doc.setFont('helvetica', 'italic');
    doc.text(wrapped, marginX + 3.5, y + 5.2);
  }

  return y + boxHeight + 5;
}

/**
 * Ekspor Buku Kas Umum (BKU) langsung ke dokumen PDF A4 Landscape
 * lengkap dengan Kop Resmi SMK Ma'arif 1 Sendang Agung dan blok tanda tangan pengesahan.
 */
export async function exportBkuToPdf(params: BkuPdfExportParams): Promise<void> {
  const {
    pengaturan,
    logoSignedUrl,
    tahunAjaran,
    bku,
    kota = 'Sendang Agung',
    tanggalLaporan,
  } = params;

  const logoPng = await resolveLogoPngDataUrl(logoSignedUrl);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const marginX = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - marginX * 2; // 269mm

  let cursorY = drawKopResmi(doc, pengaturan, logoPng, marginX, 11);

  // Judul Laporan BKU
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLOR_NAVY_DARK);
  doc.text('BUKU KAS UMUM (BKU) KOMITE', pageWidth / 2, cursorY, { align: 'center' });

  cursorY += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Periode: ${bku.labelPeriode}   |   Tahun Ajaran: ${tahunAjaran}`,
    pageWidth / 2,
    cursorY,
    { align: 'center' }
  );

  cursorY += 4.5;

  // Ringkasan Cepat 4 Kartu Horizontal
  const summaryCards = [
    { label: 'Saldo Awal Periode', value: formatRupiah(bku.saldoAwalTotal) },
    { label: 'Total Penerimaan', value: formatRupiah(bku.totalPenerimaan) },
    { label: 'Total Pengeluaran', value: formatRupiah(bku.totalPengeluaran) },
    { label: 'Saldo Akhir Total', value: formatRupiah(bku.saldoAkhirTotal) },
  ];
  const gap = 3;
  const cardW = (usableWidth - gap * 3) / 4;
  const cardH = 11.5;

  summaryCards.forEach((card, idx) => {
    const cx = marginX + idx * (cardW + gap);
    const isFinal = idx === 3;
    if (isFinal) {
      doc.setFillColor(...COLOR_FOOT_FILL);
      doc.setDrawColor(...COLOR_GOLD_ACCENT);
    } else {
      doc.setFillColor(246, 249, 254);
      doc.setDrawColor(...COLOR_BORDER);
    }
    doc.setLineWidth(0.25);
    doc.roundedRect(cx, cursorY, cardW, cardH, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLOR_MUTED);
    doc.text(card.label, cx + 3, cursorY + 4.2);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...COLOR_NAVY_DARK);
    doc.text(card.value, cx + 3, cursorY + 9.1);
  });

  cursorY += cardH + 4;

  // Susun baris tabel BKU
  const bodyRows: RowInput[] = [
    [
      { content: '-', styles: { halign: 'center', fillColor: COLOR_SUBTOTAL_FILL } },
      { content: '-', styles: { fillColor: COLOR_SUBTOTAL_FILL } },
      { content: '-', styles: { fillColor: COLOR_SUBTOTAL_FILL } },
      {
        content: `Saldo Awal (${bku.labelPeriode})`,
        styles: { fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
      { content: '-', styles: { halign: 'center', fillColor: COLOR_SUBTOTAL_FILL } },
      { content: '-', styles: { halign: 'right', fillColor: COLOR_SUBTOTAL_FILL } },
      { content: '-', styles: { halign: 'right', fillColor: COLOR_SUBTOTAL_FILL } },
      {
        content: formatRupiah(bku.saldoAwalKomite),
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
      {
        content: formatRupiah(bku.saldoAwalSeragam),
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
      {
        content: formatRupiah(bku.saldoAwalTotal),
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
    ],
  ];

  if (bku.rows.length === 0) {
    bodyRows.push([
      {
        content: 'Tidak ada transaksi pada periode ini.',
        colSpan: 10,
        styles: { halign: 'center', textColor: COLOR_MUTED, cellPadding: 4 },
      },
    ]);
  } else {
    for (const row of bku.rows) {
      bodyRows.push([
        String(row.no),
        formatTanggalIndonesia(row.tanggal),
        row.nomor_bukti,
        row.uraian,
        labelSumberDana(row.sumber),
        row.penerimaan > 0 ? formatRupiah(row.penerimaan) : '-',
        row.pengeluaran > 0 ? formatRupiah(row.pengeluaran) : '-',
        formatRupiah(row.saldoKomite),
        formatRupiah(row.saldoSeragam),
        { content: formatRupiah(row.saldoTotal), styles: { fontStyle: 'bold' } },
      ]);
    }
  }

  cursorY = runTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 15, bottom: 16 },
    theme: 'grid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
    head: [
      [
        'No',
        'Tanggal',
        'No. Bukti',
        'Uraian Transaksi',
        'Sumber',
        'Penerimaan',
        'Pengeluaran',
        'Saldo Komite',
        'Saldo Seragam',
        'Saldo Total',
      ],
    ],
    body: bodyRows,
    foot: [
      [
        {
          content: `Total Periode (${bku.labelPeriode})`,
          colSpan: 5,
          styles: { halign: 'right', fontStyle: 'bold' },
        },
        { content: formatRupiah(bku.totalPenerimaan), styles: { halign: 'right' } },
        { content: formatRupiah(bku.totalPengeluaran), styles: { halign: 'right' } },
        { content: formatRupiah(bku.saldoAkhirKomite), styles: { halign: 'right' } },
        { content: formatRupiah(bku.saldoAkhirSeragam), styles: { halign: 'right' } },
        { content: formatRupiah(bku.saldoAkhirTotal), styles: { halign: 'right' } },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.7,
      cellPadding: 2,
      textColor: [20, 30, 48],
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_HEAD_FILL,
      textColor: [255, 251, 235],
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.4,
    },
    footStyles: {
      fillColor: COLOR_FOOT_FILL,
      textColor: COLOR_NAVY_DARK,
      fontStyle: 'bold',
      lineColor: COLOR_GOLD_ACCENT,
      lineWidth: 0.28,
      cellPadding: 2.4,
    },
    alternateRowStyles: {
      fillColor: [250, 252, 255],
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 25, halign: 'left' },
      2: { cellWidth: 31, halign: 'left' },
      3: { cellWidth: 66, halign: 'left' },
      4: { cellWidth: 18, halign: 'center' },
      5: { cellWidth: 24, halign: 'right' },
      6: { cellWidth: 24, halign: 'right' },
      7: { cellWidth: 24, halign: 'right' },
      8: { cellWidth: 24, halign: 'right' },
      9: { cellWidth: 24, halign: 'right' },
    },
  });

  cursorY += 4;
  cursorY = drawTerbilangBox(doc, marginX, usableWidth, cursorY, bku.saldoAkhirTotal);

  // Blok Pengesahan 3 Kolom Sejajar (Landscape A4)
  cursorY = ensureVerticalSpace(doc, cursorY, 44, 18);
  const tglCetak =
    tanggalLaporan ||
    `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(
      new Date().getDate()
    ).padStart(2, '0')}`;

  const colW = usableWidth / 3;
  const col1Center = marginX + colW * 0.5;
  const col2Center = marginX + colW * 1.5;
  const col3Center = marginX + colW * 2.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLOR_NAVY_DARK);

  doc.text('Mengetahui,', col1Center, cursorY + 2, { align: 'center' });
  doc.text(
    `${kota.trim() || 'Sendang Agung'}, ${formatTanggalIndonesia(tglCetak)}`,
    col3Center,
    cursorY + 2,
    { align: 'center' }
  );

  doc.setFont('helvetica', 'bold');
  doc.text(`Kepala ${pengaturan.nama_sekolah}`, col1Center, cursorY + 6.8, { align: 'center' });
  doc.text('Ketua Komite', col2Center, cursorY + 6.8, { align: 'center' });
  doc.text('Bendahara Komite', col3Center, cursorY + 6.8, { align: 'center' });

  const signNameY = cursorY + 27;
  const namaKepsek = pengaturan.nama_kepala_sekolah || '........................................';
  const namaKetua = pengaturan.nama_ketua_komite || '........................................';
  const namaBendahara = pengaturan.nama_bendahara || '........................................';

  doc.setFont('helvetica', 'bold');
  doc.text(namaKepsek, col1Center, signNameY, { align: 'center' });
  doc.text(namaKetua, col2Center, signNameY, { align: 'center' });
  doc.text(namaBendahara, col3Center, signNameY, { align: 'center' });

  // Garis bawah nama pejabat
  const underline = (cx: number, text: string) => {
    const w = Math.max(36, doc.getTextWidth(text) + 2);
    doc.setDrawColor(...COLOR_NAVY_DARK);
    doc.setLineWidth(0.3);
    doc.line(cx - w / 2, signNameY + 0.9, cx + w / 2, signNameY + 0.9);
  };
  underline(col1Center, namaKepsek);
  underline(col2Center, namaKetua);
  underline(col3Center, namaBendahara);

  if (pengaturan.nip_kepala_sekolah) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(`NIP. ${pengaturan.nip_kepala_sekolah}`, col1Center, signNameY + 4.8, {
      align: 'center',
    });
  }

  addDocumentFooters(
    doc,
    `Buku Kas Umum (BKU) Komite — ${pengaturan.nama_sekolah} | Periode: ${bku.labelPeriode} (TA ${tahunAjaran})`
  );

  const safeTa = sanitizeFileSegment(tahunAjaran);
  const safePeriode = sanitizeFileSegment(bku.labelPeriode);
  doc.save(`BKU-Komite-SMK-Maarif-1-Sendang-Agung-${safePeriode}-${safeTa}.pdf`);
}

/**
 * Ekspor Laporan Pertanggungjawaban (LPJ) lengkap langsung ke dokumen PDF A4 Portrait
 * dengan Kop Resmi SMK Ma'arif 1 Sendang Agung, 6 bagian resmi LPJ, dan halaman pengesahan.
 */
export async function exportLpjToPdf(params: LpjPdfExportParams): Promise<void> {
  const {
    pengaturan,
    logoSignedUrl,
    tahunAjaran,
    bku,
    rekapKategori,
    kategoriList,
    kota,
    tanggalLaporan,
  } = params;

  const logoPng = await resolveLogoPngDataUrl(logoSignedUrl);
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const marginX = 15;
  const pageWidth = doc.internal.pageSize.getWidth();
  const usableWidth = pageWidth - marginX * 2; // 180mm

  let cursorY = drawKopResmi(doc, pengaturan, logoPng, marginX, 12);

  // Judul Laporan LPJ
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...COLOR_NAVY_DARK);
  doc.text('LAPORAN PERTANGGUNGJAWABAN KEUANGAN KOMITE', pageWidth / 2, cursorY, {
    align: 'center',
  });

  cursorY += 4.6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Periode: ${bku.labelPeriode}   ·   Tahun Ajaran: ${tahunAjaran}`,
    pageWidth / 2,
    cursorY,
    { align: 'center' }
  );

  cursorY += 6.5;

  // ==========================================
  // I. RINGKASAN KEUANGAN
  // ==========================================
  cursorY = drawSectionHeading(doc, 'I. RINGKASAN KEUANGAN', marginX, cursorY);

  cursorY = runTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 16, bottom: 16 },
    theme: 'grid',
    rowPageBreak: 'avoid',
    head: [['Uraian', 'Sumber Komite', 'Sumber Seragam', 'Total Kas']],
    body: [
      [
        'Saldo Awal',
        formatRupiah(bku.saldoAwalKomite),
        formatRupiah(bku.saldoAwalSeragam),
        { content: formatRupiah(bku.saldoAwalTotal), styles: { fontStyle: 'bold' } },
      ],
      [
        'Penerimaan',
        formatRupiah(bku.totalPenerimaanKomite),
        formatRupiah(bku.totalPenerimaanSeragam),
        { content: formatRupiah(bku.totalPenerimaan), styles: { fontStyle: 'bold' } },
      ],
      [
        'Pengeluaran',
        formatRupiah(bku.totalPengeluaranKomite),
        formatRupiah(bku.totalPengeluaranSeragam),
        { content: formatRupiah(bku.totalPengeluaran), styles: { fontStyle: 'bold' } },
      ],
    ],
    foot: [
      [
        'Saldo Akhir',
        { content: formatRupiah(bku.saldoAkhirKomite), styles: { halign: 'right' } },
        { content: formatRupiah(bku.saldoAkhirSeragam), styles: { halign: 'right' } },
        { content: formatRupiah(bku.saldoAkhirTotal), styles: { halign: 'right' } },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.3,
      textColor: [20, 30, 48],
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: COLOR_HEAD_FILL,
      textColor: [255, 251, 235],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: COLOR_FOOT_FILL,
      textColor: COLOR_NAVY_DARK,
      fontStyle: 'bold',
      lineColor: COLOR_GOLD_ACCENT,
      lineWidth: 0.28,
    },
    columnStyles: {
      0: { cellWidth: 54, halign: 'left' },
      1: { cellWidth: 42, halign: 'right' },
      2: { cellWidth: 42, halign: 'right' },
      3: { cellWidth: 42, halign: 'right' },
    },
  });

  cursorY += 3;
  cursorY = drawTerbilangBox(doc, marginX, usableWidth, cursorY, bku.saldoAkhirTotal);
  cursorY += 2.5;

  // ==========================================
  // II. RINCIAN PEMASUKAN
  // ==========================================
  cursorY = drawSectionHeading(doc, 'II. RINCIAN PEMASUKAN', marginX, cursorY);

  const pemasukanBody: RowInput[] =
    bku.inPeriodPemasukan.length === 0
      ? [
          [
            {
              content: 'Tidak ada pemasukan pada periode ini.',
              colSpan: 6,
              styles: { halign: 'center', textColor: COLOR_MUTED, cellPadding: 3.5 },
            },
          ],
        ]
      : bku.inPeriodPemasukan.map((p, idx) => [
          String(idx + 1),
          formatTanggalIndonesia(p.tanggal),
          p.nomor_bukti,
          labelSumberDana(p.sumber),
          p.keterangan || 'Pemasukan',
          formatRupiah(p.jumlah),
        ]);

  pemasukanBody.push(
    [
      {
        content: 'Subtotal Pemasukan Komite',
        colSpan: 5,
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
      {
        content: formatRupiah(bku.totalPenerimaanKomite),
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
    ],
    [
      {
        content: 'Subtotal Pemasukan Seragam',
        colSpan: 5,
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
      {
        content: formatRupiah(bku.totalPenerimaanSeragam),
        styles: { halign: 'right', fontStyle: 'bold', fillColor: COLOR_SUBTOTAL_FILL },
      },
    ]
  );

  cursorY = runTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 16, bottom: 16 },
    theme: 'grid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
    head: [['No', 'Tanggal', 'Nomor Bukti', 'Sumber', 'Keterangan', 'Jumlah']],
    body: pemasukanBody,
    foot: [
      [
        { content: 'Total Pemasukan', colSpan: 5, styles: { halign: 'right', fontStyle: 'bold' } },
        { content: formatRupiah(bku.totalPenerimaan), styles: { halign: 'right' } },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2,
      textColor: [20, 30, 48],
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_HEAD_FILL,
      textColor: [255, 251, 235],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: COLOR_FOOT_FILL,
      textColor: COLOR_NAVY_DARK,
      fontStyle: 'bold',
      lineColor: COLOR_GOLD_ACCENT,
      lineWidth: 0.28,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 27, halign: 'left' },
      2: { cellWidth: 34, halign: 'left' },
      3: { cellWidth: 20, halign: 'center' },
      4: { cellWidth: 59, halign: 'left' },
      5: { cellWidth: 30, halign: 'right' },
    },
  });

  cursorY += 7;

  // ==========================================
  // III. REKAPITULASI PENGELUARAN PER KATEGORI
  // ==========================================
  cursorY = drawSectionHeading(
    doc,
    'III. REKAPITULASI PENGELUARAN PER KATEGORI',
    marginX,
    cursorY
  );

  const totalAnggaranRekap = rekapKategori.reduce((acc, r) => acc + r.anggaran, 0);
  const rekapBody: RowInput[] =
    rekapKategori.length === 0
      ? [
          [
            {
              content: 'Belum ada data kategori atau anggaran.',
              colSpan: 8,
              styles: { halign: 'center', textColor: COLOR_MUTED, cellPadding: 3.5 },
            },
          ],
        ]
      : rekapKategori.map((r) => [
          r.kategori.kode,
          r.kategori.nama,
          formatRupiah(r.anggaran),
          formatRupiah(r.realisasiKomite),
          formatRupiah(r.realisasiSeragam),
          { content: formatRupiah(r.realisasiTotal), styles: { fontStyle: 'bold' } },
          formatRupiah(r.sisa),
          r.anggaran > 0
            ? `${r.persentase.toFixed(1)}%`
            : r.realisasiTotal > 0
              ? '>100%'
              : '0.0%',
        ]);

  cursorY = runTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 16, bottom: 16 },
    theme: 'grid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
    head: [
      [
        'Kode',
        'Nama Kategori',
        'Anggaran',
        'Real. Komite',
        'Real. Seragam',
        'Total Realisasi',
        'Sisa',
        '%',
      ],
    ],
    body: rekapBody,
    foot: [
      [
        {
          content: 'Total Keseluruhan',
          colSpan: 2,
          styles: { halign: 'right', fontStyle: 'bold' },
        },
        { content: formatRupiah(totalAnggaranRekap), styles: { halign: 'right' } },
        { content: formatRupiah(bku.totalPengeluaranKomite), styles: { halign: 'right' } },
        { content: formatRupiah(bku.totalPengeluaranSeragam), styles: { halign: 'right' } },
        { content: formatRupiah(bku.totalPengeluaran), styles: { halign: 'right' } },
        {
          content: formatRupiah(totalAnggaranRekap - bku.totalPengeluaran),
          styles: { halign: 'right' },
        },
        {
          content:
            totalAnggaranRekap > 0
              ? `${((bku.totalPengeluaran / totalAnggaranRekap) * 100).toFixed(1)}%`
              : '0.0%',
          styles: { halign: 'right' },
        },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.3,
      cellPadding: 1.8,
      textColor: [20, 30, 48],
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_HEAD_FILL,
      textColor: [255, 251, 235],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: COLOR_FOOT_FILL,
      textColor: COLOR_NAVY_DARK,
      fontStyle: 'bold',
      lineColor: COLOR_GOLD_ACCENT,
      lineWidth: 0.28,
    },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      1: { cellWidth: 43, halign: 'left' },
      2: { cellWidth: 23, halign: 'right' },
      3: { cellWidth: 22, halign: 'right' },
      4: { cellWidth: 22, halign: 'right' },
      5: { cellWidth: 23, halign: 'right' },
      6: { cellWidth: 23, halign: 'right' },
      7: { cellWidth: 12, halign: 'right' },
    },
  });

  cursorY += 7;

  // ==========================================
  // IV. RINCIAN PENGELUARAN
  // ==========================================
  cursorY = drawSectionHeading(doc, 'IV. RINCIAN PENGELUARAN', marginX, cursorY);

  const groupedPengeluaran = groupPengeluaranByKategori(bku.inPeriodPengeluaran, kategoriList);
  const pengeluaranBody: RowInput[] = [];

  if (groupedPengeluaran.length === 0) {
    pengeluaranBody.push([
      {
        content: 'Tidak ada pengeluaran pada periode ini.',
        colSpan: 7,
        styles: { halign: 'center', textColor: COLOR_MUTED, cellPadding: 3.5 },
      },
    ]);
  } else {
    let nomorUrut = 1;
    for (const grp of groupedPengeluaran) {
      const groupHeaderCell: CellDef = {
        content: `Kategori ${grp.kode} — ${grp.nama}`,
        colSpan: 7,
        styles: {
          fontStyle: 'bold',
          fillColor: COLOR_SUBTOTAL_FILL,
          textColor: COLOR_NAVY_DARK,
        },
      };
      pengeluaranBody.push([groupHeaderCell]);

      for (const item of grp.items) {
        pengeluaranBody.push([
          String(nomorUrut++),
          formatTanggalIndonesia(item.tanggal),
          item.nomor_bukti,
          item.uraian,
          labelSumberDana(item.sumber),
          item.penerima || '-',
          formatRupiah(item.jumlah),
        ]);
      }

      pengeluaranBody.push([
        {
          content: `Subtotal Kategori ${grp.kode}`,
          colSpan: 6,
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 253] },
        },
        {
          content: formatRupiah(grp.subtotal),
          styles: { halign: 'right', fontStyle: 'bold', fillColor: [248, 250, 253] },
        },
      ]);
    }
  }

  cursorY = runTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 16, bottom: 16 },
    theme: 'grid',
    showHead: 'everyPage',
    showFoot: 'lastPage',
    rowPageBreak: 'avoid',
    head: [['No', 'Tanggal', 'Nomor Bukti', 'Uraian', 'Sumber', 'Penerima', 'Jumlah']],
    body: pengeluaranBody,
    foot: [
      [
        {
          content: 'Total Pengeluaran',
          colSpan: 6,
          styles: { halign: 'right', fontStyle: 'bold' },
        },
        { content: formatRupiah(bku.totalPengeluaran), styles: { halign: 'right' } },
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 7.6,
      cellPadding: 1.9,
      textColor: [20, 30, 48],
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_HEAD_FILL,
      textColor: [255, 251, 235],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: COLOR_FOOT_FILL,
      textColor: COLOR_NAVY_DARK,
      fontStyle: 'bold',
      lineColor: COLOR_GOLD_ACCENT,
      lineWidth: 0.28,
    },
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 25, halign: 'left' },
      2: { cellWidth: 31, halign: 'left' },
      3: { cellWidth: 50, halign: 'left' },
      4: { cellWidth: 16, halign: 'center' },
      5: { cellWidth: 23, halign: 'left' },
      6: { cellWidth: 26, halign: 'right' },
    },
  });

  cursorY += 7;

  // ==========================================
  // V. DAFTAR BUKTI PENDUKUNG
  // ==========================================
  cursorY = drawSectionHeading(doc, 'V. DAFTAR BUKTI PENDUKUNG', marginX, cursorY);

  const buktiBody: RowInput[] =
    bku.inPeriodPengeluaran.length === 0
      ? [
          [
            {
              content: 'Tidak ada dokumen bukti pengeluaran pada periode ini.',
              colSpan: 5,
              styles: { halign: 'center', textColor: COLOR_MUTED, cellPadding: 3.5 },
            },
          ],
        ]
      : bku.inPeriodPengeluaran.map((item, idx) => [
          String(idx + 1),
          formatTanggalIndonesia(item.tanggal),
          item.nomor_bukti,
          item.uraian,
          {
            content: item.bukti_url ? 'Ada' : 'Tidak Ada',
            styles: { fontStyle: item.bukti_url ? 'bold' : 'normal', halign: 'center' },
          },
        ]);

  cursorY = runTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: 16, bottom: 16 },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    head: [['No', 'Tanggal', 'Nomor Bukti', 'Uraian Transaksi', 'Status Lampiran']],
    body: buktiBody,
    styles: {
      font: 'helvetica',
      fontSize: 7.8,
      cellPadding: 2,
      textColor: [20, 30, 48],
      lineColor: COLOR_BORDER,
      lineWidth: 0.2,
      valign: 'middle',
    },
    headStyles: {
      fillColor: COLOR_HEAD_FILL,
      textColor: [255, 251, 235],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 27, halign: 'left' },
      2: { cellWidth: 35, halign: 'left' },
      3: { cellWidth: 80, halign: 'left' },
      4: { cellWidth: 28, halign: 'center' },
    },
  });

  cursorY += 8;

  // ==========================================
  // VI. PERNYATAAN & TANDA TANGAN PENGESAHAN
  // ==========================================
  cursorY = ensureVerticalSpace(doc, cursorY, 84, 18);
  cursorY = drawSectionHeading(doc, 'VI. PERNYATAAN', marginX, cursorY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(20, 30, 48);
  const pernyataanText =
    'Demikian laporan pertanggungjawaban keuangan Komite ini dibuat dengan sebenarnya disertai bukti-bukti yang sah untuk dapat dipergunakan sebagaimana mestinya.';
  const wrappedPernyataan = doc.splitTextToSize(pernyataanText, usableWidth);
  doc.text(wrappedPernyataan, marginX, cursorY + 1.5);

  cursorY += wrappedPernyataan.length * 4.4 + 5;

  // Tempat & Tanggal Pengesahan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(
    `${kota.trim() || 'Sendang Agung'}, ${formatTanggalIndonesia(tanggalLaporan)}`,
    pageWidth - marginX,
    cursorY,
    { align: 'right' }
  );

  cursorY += 7;

  // Baris Atas: Ketua Komite (Kiri) & Bendahara Komite (Kanan)
  const leftColCenter = marginX + usableWidth * 0.25;
  const rightColCenter = marginX + usableWidth * 0.75;

  doc.setFont('helvetica', 'bold');
  doc.text('Ketua Komite', leftColCenter, cursorY, { align: 'center' });
  doc.text('Bendahara Komite', rightColCenter, cursorY, { align: 'center' });

  const row1SignY = cursorY + 20;
  const namaKetua = pengaturan.nama_ketua_komite || '........................................';
  const namaBendahara = pengaturan.nama_bendahara || '........................................';

  doc.text(namaKetua, leftColCenter, row1SignY, { align: 'center' });
  doc.text(namaBendahara, rightColCenter, row1SignY, { align: 'center' });

  const drawSignUnderline = (cx: number, yPos: number, label: string) => {
    const w = Math.max(38, doc.getTextWidth(label) + 2);
    doc.setDrawColor(...COLOR_NAVY_DARK);
    doc.setLineWidth(0.3);
    doc.line(cx - w / 2, yPos + 0.9, cx + w / 2, yPos + 0.9);
  };

  drawSignUnderline(leftColCenter, row1SignY, namaKetua);
  drawSignUnderline(rightColCenter, row1SignY, namaBendahara);

  // Baris Bawah: Mengetahui Kepala Sekolah (Tengah)
  const row2TopY = row1SignY + 9;
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', pageWidth / 2, row2TopY, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.text(`Kepala ${pengaturan.nama_sekolah}`, pageWidth / 2, row2TopY + 4.5, { align: 'center' });

  const row2SignY = row2TopY + 24.5;
  const namaKepsek = pengaturan.nama_kepala_sekolah || '........................................';
  doc.text(namaKepsek, pageWidth / 2, row2SignY, { align: 'center' });
  drawSignUnderline(pageWidth / 2, row2SignY, namaKepsek);

  if (pengaturan.nip_kepala_sekolah) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.text(`NIP. ${pengaturan.nip_kepala_sekolah}`, pageWidth / 2, row2SignY + 4.6, {
      align: 'center',
    });
  }

  addDocumentFooters(
    doc,
    `LPJ Keuangan Komite — ${pengaturan.nama_sekolah} | Periode: ${bku.labelPeriode} (TA ${tahunAjaran})`
  );

  const safeTa = sanitizeFileSegment(tahunAjaran);
  const safePeriode = sanitizeFileSegment(bku.labelPeriode);
  doc.save(`LPJ-Komite-SMK-Maarif-1-Sendang-Agung-${safePeriode}-${safeTa}.pdf`);
}
