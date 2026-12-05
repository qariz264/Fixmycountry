/**
 * Compresses an image File or base64 data URL into a compact JPEG data URL
 * so photos fit comfortably inside Firestore's 1 MiB document limit.
 */
export async function compressImageFile(
  file: File,
  maxWidth = 960,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawResult = reader.result as string;
      if (!file.type.startsWith('image/')) {
        // Non-image files (e.g. small videos): only allow if compact (< 280 KB)
        if (rawResult.length <= 280_000) {
          resolve(rawResult);
        } else {
          reject(new Error('Video/document file is too large for direct upload. Please paste a link or upload an image photo.'));
        }
        return;
      }
      compressDataUrl(rawResult, maxWidth, quality).then(resolve).catch(() => resolve(rawResult));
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
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(dataUrl);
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
      ctx.drawImage(img, 0, 0, targetW, targetH);
      let compressed = canvas.toDataURL('image/jpeg', quality);
      if (compressed.length > 320_000) {
        compressed = canvas.toDataURL('image/jpeg', 0.5);
      }
      resolve(compressed);
    };
    img.src = dataUrl;
  });
}

export async function sanitizePhotosForFirestore(photos: string[]): Promise<string[]> {
  const limited = (photos || []).filter((p) => typeof p === 'string' && p.trim().length > 0).slice(0, 4);
  const processed: string[] = [];
  for (const item of limited) {
    if (item.startsWith('data:image')) {
      const compact = item.length > 300_000 ? await compressDataUrl(item, 800, 0.6) : item;
      if (compact.length <= 340_000) {
        processed.push(compact);
      }
    } else if (item.length <= 340_000) {
      processed.push(item);
    }
  }
  return processed;
}
