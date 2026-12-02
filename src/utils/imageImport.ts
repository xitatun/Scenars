export interface ImportedImageResult {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Imports a user-selected image file, resizes it safely for browser localStorage,
 * and outputs a clean JPEG/PNG data URL natively supported by Word (.docx) and PDF exports.
 */
export async function importImageFile(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; quality?: number }
): Promise<ImportedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Выберите файл изображения (PNG, JPG, WebP или GIF).');
  }

  const maxWidth = options?.maxWidth ?? 1000;
  const maxHeight = options?.maxHeight ?? 800;
  const quality = options?.quality ?? 0.84;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Не удалось прочитать файл изображения.'));
    };
    reader.onerror = () => reject(new Error('Ошибка чтения файла изображения.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Не удалось декодировать изображение.'));
    el.src = rawDataUrl;
  });

  let targetW = img.naturalWidth || img.width || 600;
  let targetH = img.naturalHeight || img.height || 400;

  if (targetW > maxWidth) {
    targetH = Math.round((targetH * maxWidth) / targetW);
    targetW = maxWidth;
  }
  if (targetH > maxHeight) {
    targetW = Math.round((targetW * maxHeight) / targetH);
    targetH = maxHeight;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, targetW);
  canvas.height = Math.max(1, targetH);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl, width: targetW, height: targetH };
  }

  // Paint white backdrop for JPEG so transparent PNGs never turn black in Word/PDF
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const outputDataUrl = canvas.toDataURL('image/jpeg', quality);
  return {
    dataUrl: outputDataUrl,
    width: canvas.width,
    height: canvas.height,
  };
}

export async function getImageMetrics(
  dataUrl: string
): Promise<{
  width: number;
  height: number;
  format: 'jpg' | 'png';
  bytes: Uint8Array;
  safeDataUrl: string;
} | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image load failed'));
      el.src = dataUrl;
    });

    const width = img.naturalWidth || img.width || 400;
    const height = img.naturalHeight || img.height || 300;

    // Normalize non-JPEG/PNG data URLs (e.g. WebP) to JPEG for Word & PDF compatibility
    let safeDataUrl = dataUrl;
    let format: 'jpg' | 'png' = 'jpg';
    if (dataUrl.startsWith('data:image/png')) {
      format = 'png';
    } else if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
      format = 'jpg';
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        safeDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        format = 'jpg';
      }
    }

    const base64 = safeDataUrl.split(',')[1] ?? '';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }

    return { width, height, format, bytes, safeDataUrl };
  } catch {
    return null;
  }
}
