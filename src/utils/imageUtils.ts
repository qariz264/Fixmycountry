/**
 * Utilities for compressing uploaded evidence photos & videos cleanly
 * so ALL uploaded images (up to 4 per report) fit inside Firestore's 1 MiB limit
 * and render reliably for every user on every device.
 */

export const DEFAULT_REPORT_PHOTO_FALLBACK =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%230f766e'/%3E%3Cstop offset='100%25' stop-color='%230f172a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23g)'/%3E%3Ccircle cx='400' cy='185' r='44' fill='rgba(255,255,255,0.14)'/%3E%3Cpath d='M380 185h40M400 165v40' stroke='%2399f6e4' stroke-width='5' stroke-linecap='round'/%3E%3Ctext x='400' y='265' text-anchor='middle' fill='%23ffffff' font-family='system-ui,sans-serif' font-size='24' font-weight='700'%3EFixMyCountry Civic Registry%3C/text%3E%3Ctext x='400' y='298' text-anchor='middle' fill='%23cbd5e1' font-family='system-ui,sans-serif' font-size='15'%3ENo photo attached by reporter%3C/text%3E%3C/svg%3E";

export const BROKEN_LEGACY_REPORT_PHOTO_PREFIX =
  'https://images.unsplash.com/photo-1541888946425-d0fbb186a5b3';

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

export async function compressImageFile(
  file: File,
  maxWidth = 680,
  quality = 0.58
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read media file.'));
    reader.onload = () => {
      const rawResult = reader.result as string;
      const looksLikeImage = isImageFile(file) || rawResult.startsWith('data:image/');
      if (!looksLikeImage) {
        // Non-image files (e.g. small video clips): allow up to 120 KB
        if (rawResult.length <= 120_000) {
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

      compressDataUrlToBudget(rawResult, 75_000, maxWidth, quality)
        .then((compressed) => {
          if (compressed.length <= 160_000) {
            resolve(compressed);
          } else {
            reject(new Error('Image format could not be compressed for upload. Please try a JPEG or PNG photo.'));
          }
        })
        .catch(() => {
          if (rawResult.length <= 120_000) {
            resolve(rawResult);
          } else {
            reject(new Error('Unable to decode image file. Please try a JPEG or PNG photo.'));
          }
        });
    };
    reader.readAsDataURL(file);
  });
}

export async function compressDataUrl(
  dataUrl: string,
  maxWidth = 960,
  quality = 0.72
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
      // Fill white background before JPEG export so transparent PNGs stay clean
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      let compressed = canvas.toDataURL('image/jpeg', quality);
      if (compressed.length > 300_000) {
        compressed = canvas.toDataURL('image/jpeg', Math.min(quality, 0.5));
      }
      resolve(compressed);
    };
    img.src = dataUrl;
  });
}

export async function compressDataUrlToBudget(
  dataUrl: string,
  maxBytes: number,
  initialWidth = 960,
  initialQuality = 0.72
): Promise<string> {
  if (!dataUrl.startsWith('data:image')) {
    return dataUrl;
  }
  if (dataUrl.length <= maxBytes && !dataUrl.startsWith('data:image/png')) {
    return dataUrl;
  }

  const attempts: Array<[number, number]> = [
    [initialWidth, initialQuality],
    [800, 0.6],
    [640, 0.5],
    [520, 0.42],
    [400, 0.36],
    [320, 0.3],
    [240, 0.25],
    [180, 0.2],
    [140, 0.18]
  ];

  let best = dataUrl;
  for (const [w, q] of attempts) {
    const candidate = await compressDataUrl(dataUrl, w, q);
    if (candidate.length < best.length || !best.startsWith('data:image/jpeg')) {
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
  maxBytes = 75_000
): Promise<string> {
  const trimmed = (photoUrl || '').trim();
  if (!isShareableMediaUrl(trimmed)) {
    return fallbackUrl;
  }
  if (trimmed.startsWith('data:image')) {
    try {
      const compressed = await compressDataUrlToBudget(trimmed, maxBytes, 680, 0.56);
      return compressed.length <= 160_000 ? compressed : fallbackUrl;
    } catch {
      return trimmed.length <= 160_000 ? trimmed : fallbackUrl;
    }
  }
  return trimmed.length <= 160_000 ? trimmed : fallbackUrl;
}

export async function sanitizePhotosForFirestore(photos: string[]): Promise<string[]> {
  const limited = (photos || [])
    .filter((p) => typeof p === 'string' && isShareableMediaUrl(p))
    .map((p) => p.trim())
    .slice(0, 4);

  if (limited.length === 0) return [];

  // Keep total photo payload compact (~160 KB) so documents minimize 4 KiB Firestore read units while preserving up to 4 images.
  const MAX_TOTAL = 160_000;
  const dataImageCount = limited.filter((p) => p.startsWith('data:image')).length;
  const nonDataBytes = limited
    .filter((p) => !p.startsWith('data:image'))
    .reduce((sum, p) => sum + p.length, 0);

  const perImageBudget = Math.min(
    75_000,
    Math.max(35_000, Math.floor((MAX_TOTAL - nonDataBytes) / Math.max(1, dataImageCount)))
  );

  const processed: string[] = [];
  let totalBytes = 0;

  for (const item of limited) {
    let candidate = item;
    if (item.startsWith('data:image')) {
      try {
        candidate = await compressDataUrlToBudget(item, perImageBudget, 640, 0.56);
      } catch {
        candidate = item;
      }
      const remaining = MAX_TOTAL - totalBytes;
      if (candidate.length > remaining && remaining >= 20_000) {
        try {
          candidate = await compressDataUrlToBudget(item, Math.max(20_000, remaining - 2_000), 420, 0.32);
        } catch {
          // keep candidate
        }
      }
    }

    if (candidate.length <= 160_000 && totalBytes + candidate.length <= MAX_TOTAL) {
      processed.push(candidate);
      totalBytes += candidate.length;
    } else {
      throw new Error(
        'One of the uploaded images is too large to store with the rest of your attachments. Please remove an extra file or use smaller JPEG/PNG photos.'
      );
    }
  }

  return processed;
}
