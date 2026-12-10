/**
 * Utilities for high-resolution image optimization so uploaded evidence photos
 * retain sharp HD detail (up to 1920px wide via WebP/JPEG encoding) while staying
 * within Firestore's 500 KB per-field rule and 1 MiB document size limit.
 */

export const DEFAULT_REPORT_PHOTO_FALLBACK =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230f766e'/%3E%3Cstop offset='100%25' stop-color='%230f172a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g)'/%3E%3Ccircle cx='400' cy='185' r='44' fill='rgba(255,255,255,0.14)'/%3E%3Cpath d='M380 185h40M400 165v40' stroke='%2399f6e4' stroke-width='5' stroke-linecap='round'/%3E%3Ctext x='400' y='265' text-anchor='middle' fill='%23ffffff' font-family='system-ui,sans-serif' font-size='24' font-weight='700'%3EFixMyCountry Civic Registry%3C/text%3E%3Ctext x='400' y='298' text-anchor='middle' fill='%23cbd5e1' font-family='system-ui,sans-serif' font-size='15'%3ENo photo attached by reporter%3C/text%3E%3C/svg%3E";

export const BROKEN_LEGACY_REPORT_PHOTO_PREFIX =
  'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3';

export const HIGH_RES_MAX_WIDTH = 1920;
export const HIGH_RES_DEFAULT_QUALITY = 0.88;
export const SINGLE_PHOTO_TARGET_BYTES = 320_000;
export const SINGLE_PHOTO_HARD_LIMIT_BYTES = 440_000; // Stays below firestore.rules 500,000 byte limit
export const REPORT_PHOTOS_TOTAL_BUDGET_BYTES = 660_000; // Leaves ample room inside Firestore's 1 MiB doc limit

export function isShareableMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:') || trimmed.startsWith('file:')) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('data:video/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  );
}

export function normalizeDisplayMediaUrl(url: unknown): string {
  if (typeof url !== 'string') return DEFAULT_REPORT_PHOTO_FALLBACK;
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:') || trimmed.startsWith('file:')) {
    return DEFAULT_REPORT_PHOTO_FALLBACK;
  }
  if (trimmed.startsWith(BROKEN_LEGACY_REPORT_PHOTO_PREFIX)) {
    return DEFAULT_REPORT_PHOTO_FALLBACK;
  }
  return trimmed;
}

function isImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif|svg)$/i.test(file.name || '');
}

function isWebNativeDataImage(dataUrl: string): boolean {
  return /^data:image\/(jpeg|jpg|webp|png|gif|avif);base64,/i.test(dataUrl);
}

function encodeCanvasHighQuality(canvas: HTMLCanvasElement, quality: number): string {
  // Prefer WebP when supported (~30-40% sharper detail per byte than JPEG)
  const webpData = canvas.toDataURL('image/webp', quality);
  const jpegData = canvas.toDataURL('image/jpeg', quality);

  if (webpData.startsWith('data:image/webp') && webpData.length <= jpegData.length) {
    return webpData;
  }
  return jpegData;
}

export async function compressImageFile(
  file: File,
  maxWidth = HIGH_RES_MAX_WIDTH,
  quality = HIGH_RES_DEFAULT_QUALITY
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.onload = () => {
      const rawResult = reader.result as string;
      const looksLikeImage = isImageFile(file) || rawResult.startsWith('data:image/');
      if (!looksLikeImage) {
        // Non-image files (e.g. small video clips): allow up to 350 KB
        if (rawResult.length <= 350_000) {
          resolve(rawResult);
        } else {
          reject(
            new Error(
              'Video/document file is too large for direct upload. Please paste a link or upload an image photo.'
            )
          );
        }
        return;
      }

      compressDataUrlToBudget(rawResult, SINGLE_PHOTO_TARGET_BYTES, maxWidth, quality)
        .then((compressed) => {
          if (compressed.length <= SINGLE_PHOTO_HARD_LIMIT_BYTES) {
            resolve(compressed);
          } else {
            reject(new Error('Image format could not be optimized for upload. Please try a JPEG, PNG, or WebP photo.'));
          }
        })
        .catch(() => {
          if (rawResult.length <= SINGLE_PHOTO_HARD_LIMIT_BYTES && isWebNativeDataImage(rawResult)) {
            resolve(rawResult);
          } else {
            reject(new Error('Unable to decode image file. Please try a JPEG, PNG, or WebP photo.'));
          }
        });
    };
    reader.readAsDataURL(file);
  });
}

export async function compressDataUrl(
  dataUrl: string,
  maxWidth = HIGH_RES_MAX_WIDTH,
  quality = HIGH_RES_DEFAULT_QUALITY
): Promise<string> {
  if (!dataUrl.startsWith('data:image')) {
    return dataUrl;
  }
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Unsupported image format.'));
    img.onload = () => {
      const ratio = img.width > maxWidth ? maxWidth / img.width : 1;
      const targetW = Math.max(1, Math.round(img.width * ratio));
      const targetH = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      // Fill white background before export so transparent PNGs stay clean
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      let compressed = encodeCanvasHighQuality(canvas, quality);
      if (compressed.length > SINGLE_PHOTO_HARD_LIMIT_BYTES) {
        compressed = encodeCanvasHighQuality(canvas, Math.min(quality, 0.72));
      }
      resolve(compressed);
    };
    img.src = dataUrl;
  });
}

export async function compressDataUrlToBudget(
  dataUrl: string,
  maxBytes: number,
  initialWidth = HIGH_RES_MAX_WIDTH,
  initialQuality = HIGH_RES_DEFAULT_QUALITY
): Promise<string> {
  if (!dataUrl.startsWith('data:image')) {
    return dataUrl;
  }
  if (dataUrl.length <= maxBytes && isWebNativeDataImage(dataUrl)) {
    return dataUrl;
  }

  // HD-first optimization ladder: preserve high resolution before stepping down dimensions
  const attempts: Array<[number, number]> = [
    [initialWidth, initialQuality],
    [Math.min(initialWidth, 1600), 0.84],
    [Math.min(initialWidth, 1600), 0.76],
    [Math.min(initialWidth, 1440), 0.72],
    [Math.min(initialWidth, 1280), 0.68],
    [1080, 0.62],
    [960, 0.56],
    [800, 0.48],
    [640, 0.4],
    [480, 0.34]
  ];

  let best = dataUrl;
  for (const [w, q] of attempts) {
    const candidate = await compressDataUrl(dataUrl, w, q);
    if (candidate.length < best.length || !isWebNativeDataImage(best)) {
      best = candidate;
    }
    if (best.length <= maxBytes) {
      return best;
    }
  }
  return best;
}

export async function compressSinglePhotoForFirestore(
  photoUrl: string,
  fallbackUrl: string,
  maxBytes = 260_000
): Promise<string> {
  const trimmed = (photoUrl || '').trim();
  if (!isShareableMediaUrl(trimmed)) {
    return fallbackUrl;
  }
  if (trimmed.startsWith('data:image')) {
    try {
      const compressed = await compressDataUrlToBudget(trimmed, maxBytes, 1600, 0.86);
      return compressed.length <= SINGLE_PHOTO_HARD_LIMIT_BYTES ? compressed : fallbackUrl;
    } catch {
      return trimmed.length <= SINGLE_PHOTO_HARD_LIMIT_BYTES ? trimmed : fallbackUrl;
    }
  }
  return trimmed.length <= SINGLE_PHOTO_HARD_LIMIT_BYTES ? trimmed : fallbackUrl;
}

export async function sanitizePhotosForFirestore(photos: string[]): Promise<string[]> {
  const limited = (photos || [])
    .filter((p) => typeof p === 'string' && isShareableMediaUrl(p))
    .map((p) => p.trim())
    .slice(0, 4);

  if (limited.length === 0) return [];

  // Allocate generous HD byte budgets across up to 4 photos while remaining safely below Firestore's 1 MiB document cap.
  const MAX_TOTAL = REPORT_PHOTOS_TOTAL_BUDGET_BYTES;
  const dataImageCount = limited.filter((p) => p.startsWith('data:image')).length;
  const nonDataBytes = limited
    .filter((p) => !p.startsWith('data:image'))
    .reduce((sum, p) => sum + p.length, 0);

  const perImageBudget = Math.min(
    380_000,
    Math.max(120_000, Math.floor((MAX_TOTAL - nonDataBytes) / Math.max(1, dataImageCount)))
  );

  const processed: string[] = [];
  let totalBytes = 0;

  for (const item of limited) {
    let candidate = item;
    if (item.startsWith('data:image')) {
      try {
        candidate = await compressDataUrlToBudget(
          item,
          perImageBudget,
          dataImageCount === 1 ? 1920 : 1600,
          0.86
        );
      } catch {
        candidate = item;
      }
      const remaining = MAX_TOTAL - totalBytes;
      if (candidate.length > remaining && remaining >= 60_000) {
        try {
          candidate = await compressDataUrlToBudget(
            item,
            Math.max(60_000, remaining - 4_000),
            1280,
            0.7
          );
        } catch {
          // keep candidate
        }
      }
    }

    if (candidate.length <= SINGLE_PHOTO_HARD_LIMIT_BYTES && totalBytes + candidate.length <= MAX_TOTAL) {
      processed.push(candidate);
      totalBytes += candidate.length;
    } else {
      throw new Error(
        'One of the uploaded images is too large to store with the rest of your attachments. Please remove an extra file or use smaller JPEG/PNG/WebP photos.'
      );
    }
  }

  return processed;
}
