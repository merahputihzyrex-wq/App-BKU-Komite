const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];

/**
 * Validasi dan kompres foto bukti (JPG / PNG) di sisi browser hingga sekitar <= 1 MB.
 */
export async function compressImageFile(
  file: File,
  maxBytes: number = 1024 * 1024
): Promise<{ blob: Blob; ext: 'jpg' | 'png'; mimeType: string }> {
  const lowerName = file.name.toLowerCase();
  const isAllowedMime = ALLOWED_TYPES.includes(file.type.toLowerCase());
  const isAllowedExt =
    lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg') || lowerName.endsWith('.png');

  if (!isAllowedMime && !isAllowedExt) {
    throw new Error('Format foto bukti harus berupa JPG atau PNG.');
  }

  if (file.size <= maxBytes && (file.type === 'image/jpeg' || file.type === 'image/png')) {
    const ext = file.type === 'image/png' ? 'png' : 'jpg';
    return { blob: file, ext, mimeType: file.type };
  }

  const img = await loadImage(file);
  const maxDimensions = [1600, 1280, 1024];
  const qualities = [0.85, 0.72, 0.58, 0.45];

  let lastBlob: Blob | null = null;

  for (const maxDim of maxDimensions) {
    const { width, height } = fitDimension(img.width, img.height, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    // Latar putih untuk PNG transparan saat dikompres ke JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const q of qualities) {
      const blob = await canvasToBlob(canvas, 'image/jpeg', q);
      lastBlob = blob;
      if (blob.size <= maxBytes) {
        return { blob, ext: 'jpg', mimeType: 'image/jpeg' };
      }
    }
  }

  if (lastBlob) {
    return { blob: lastBlob, ext: 'jpg', mimeType: 'image/jpeg' };
  }

  throw new Error('Gagal mengompres gambar bukti. Gunakan gambar lain yang lebih kecil.');
}

const LOGO_ALLOWED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
];

/**
 * Siapkan berkas logo sekolah (PNG / JPG / WebP / SVG):
 * mempertahankan latar transparan untuk PNG/WebP/SVG, mengecilkan dimensi maks 320px,
 * serta menghasilkan Blob dan Data URL ringkas untuk pratinjau instan & cadangan penyimpanan.
 */
export async function prepareLogoImage(
  file: File
): Promise<{ blob: Blob; ext: 'png' | 'jpg'; mimeType: string; dataUrl: string }> {
  const lowerName = file.name.toLowerCase();
  const mime = file.type.toLowerCase();
  const isAllowedMime = LOGO_ALLOWED_TYPES.includes(mime);
  const isAllowedExt =
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.webp') ||
    lowerName.endsWith('.svg');

  if (!isAllowedMime && !isAllowedExt) {
    throw new Error('Format logo sekolah harus berupa PNG, JPG, WebP, atau SVG.');
  }

  const isJpeg =
    mime === 'image/jpeg' ||
    mime === 'image/jpg' ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg');

  const img = await loadImage(file);
  const targetDims = [320, 240];

  for (const maxDim of targetDims) {
    const { width, height } = fitDimension(img.width || 320, img.height || 320, maxDim);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan gambar.');
    }

    if (isJpeg) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = isJpeg ? 'image/jpeg' : 'image/png';
    const outExt: 'jpg' | 'png' = isJpeg ? 'jpg' : 'png';
    const quality = isJpeg ? 0.88 : 0.92;
    const blob = await canvasToBlob(canvas, outMime, quality);
    const dataUrl = canvas.toDataURL(outMime, quality);

    if (blob.size <= 250 * 1024 || maxDim === 240) {
      return { blob, ext: outExt, mimeType: outMime, dataUrl };
    }
  }

  throw new Error('Gagal memproses berkas logo sekolah. Gunakan berkas gambar lain.');
}

function fitDimension(
  w: number,
  h: number,
  maxDim: number
): { width: number; height: number } {
  if (w <= maxDim && h <= maxDim) {
    return { width: w, height: h };
  }
  if (w >= h) {
    return { width: maxDim, height: Math.max(1, Math.round((h * maxDim) / w)) };
  }
  return { width: Math.max(1, Math.round((w * maxDim) / h)), height: maxDim };
}

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Berkas gambar rusak atau tidak dapat dibaca.'));
    };
    img.src = url;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Gagal memproses kompresi gambar.'));
      },
      mimeType,
      quality
    );
  });
}
