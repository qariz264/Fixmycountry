/**
 * Pure TypeScript EXIF/TIFF GPS metadata extractor.
 * Reads raw image bytes before client-side canvas compression strips EXIF metadata.
 */

export interface ExifGpsResult {
  latitude: number;
  longitude: number;
  altitude?: number;
}

const MAX_EXIF_SCAN_BYTES = 512 * 1024; // 512 KB covers JPEG APP1, WebP EXIF chunks, and HEIC headers

function readUint16(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset < 0 || offset + 2 > view.byteLength) return 0;
  return view.getUint16(offset, littleEndian);
}

function readUint32(view: DataView, offset: number, littleEndian: boolean): number {
  if (offset < 0 || offset + 4 > view.byteLength) return 0;
  return view.getUint32(offset, littleEndian);
}

function readAscii(view: DataView, offset: number, length: number): string {
  const end = Math.min(view.byteLength, offset + length);
  let out = '';
  for (let i = offset; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset < 0 || offset + 8 > view.byteLength) return null;
  const numerator = readUint32(view, offset, littleEndian);
  const denominator = readUint32(view, offset + 4, littleEndian);
  if (denominator === 0) return null;
  return numerator / denominator;
}

function readDmsCoordinate(
  view: DataView,
  tiffStart: number,
  valueOffset: number,
  count: number,
  littleEndian: boolean,
): number | null {
  if (count < 3) return null;
  const absOffset = tiffStart + valueOffset;
  if (absOffset < 0 || absOffset + 24 > view.byteLength) return null;

  const deg = readRational(view, absOffset, littleEndian);
  const min = readRational(view, absOffset + 8, littleEndian);
  const sec = readRational(view, absOffset + 16, littleEndian);

  if (deg === null || min === null || sec === null) return null;
  if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return null;

  return deg + min / 60 + sec / 3600;
}

function parseTiffGps(view: DataView, tiffStart: number): ExifGpsResult | null {
  if (tiffStart < 0 || tiffStart + 8 > view.byteLength) return null;

  const byteOrder0 = view.getUint8(tiffStart);
  const byteOrder1 = view.getUint8(tiffStart + 1);
  let littleEndian = false;

  if (byteOrder0 === 0x49 && byteOrder1 === 0x49) {
    littleEndian = true; // II*\0
  } else if (byteOrder0 === 0x4d && byteOrder1 === 0x4d) {
    littleEndian = false; // MM\0*
  } else {
    return null;
  }

  const magic = readUint16(view, tiffStart + 2, littleEndian);
  if (magic !== 42) return null;

  const ifd0RelOffset = readUint32(view, tiffStart + 4, littleEndian);
  const ifd0Offset = tiffStart + ifd0RelOffset;
  if (ifd0Offset < tiffStart || ifd0Offset + 2 > view.byteLength) return null;

  const entryCount = readUint16(view, ifd0Offset, littleEndian);
  let gpsIfdRelOffset: number | null = null;

  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifd0Offset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;
    const tag = readUint16(view, entryOffset, littleEndian);
    if (tag === 0x8825) {
      gpsIfdRelOffset = readUint32(view, entryOffset + 8, littleEndian);
      break;
    }
  }

  if (gpsIfdRelOffset === null) return null;
  const gpsIfdOffset = tiffStart + gpsIfdRelOffset;
  if (gpsIfdOffset < tiffStart || gpsIfdOffset + 2 > view.byteLength) return null;

  const gpsEntryCount = readUint16(view, gpsIfdOffset, littleEndian);
  let latRef = '';
  let lonRef = '';
  let latVal: number | null = null;
  let lonVal: number | null = null;
  let altVal: number | undefined;
  let altRef = 0;

  for (let i = 0; i < gpsEntryCount; i++) {
    const entryOffset = gpsIfdOffset + 2 + i * 12;
    if (entryOffset + 12 > view.byteLength) break;

    const tag = readUint16(view, entryOffset, littleEndian);
    const type = readUint16(view, entryOffset + 2, littleEndian);
    const count = readUint32(view, entryOffset + 4, littleEndian);
    const valueOrOffset = readUint32(view, entryOffset + 8, littleEndian);

    if (tag === 0x0001 && type === 2) {
      // GPSLatitudeRef: 'N' or 'S' stored inline in 4-byte field when count <= 4
      latRef = count <= 4 ? readAscii(view, entryOffset + 8, Math.min(count, 4)) : readAscii(view, tiffStart + valueOrOffset, count);
    } else if (tag === 0x0002 && (type === 5 || type === 10)) {
      latVal = readDmsCoordinate(view, tiffStart, valueOrOffset, count, littleEndian);
    } else if (tag === 0x0003 && type === 2) {
      // GPSLongitudeRef: 'E' or 'W'
      lonRef = count <= 4 ? readAscii(view, entryOffset + 8, Math.min(count, 4)) : readAscii(view, tiffStart + valueOrOffset, count);
    } else if (tag === 0x0004 && (type === 5 || type === 10)) {
      lonVal = readDmsCoordinate(view, tiffStart, valueOrOffset, count, littleEndian);
    } else if (tag === 0x0005 && type === 1) {
      altRef = view.getUint8(entryOffset + 8);
    } else if (tag === 0x0006 && type === 5) {
      const alt = readRational(view, tiffStart + valueOrOffset, littleEndian);
      if (alt !== null && Number.isFinite(alt)) {
        altVal = alt;
      }
    }
  }

  if (latVal === null || lonVal === null) return null;

  let latitude = latVal;
  let longitude = lonVal;

  if (latRef.toUpperCase().startsWith('S')) latitude = -Math.abs(latitude);
  else if (latRef.toUpperCase().startsWith('N')) latitude = Math.abs(latitude);

  if (lonRef.toUpperCase().startsWith('W')) longitude = -Math.abs(longitude);
  else if (lonRef.toUpperCase().startsWith('E')) longitude = Math.abs(longitude);

  // Reject invalid / null-island coordinates
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    (Math.abs(latitude) < 0.0001 && Math.abs(longitude) < 0.0001)
  ) {
    return null;
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    ...(altVal !== undefined ? { altitude: Number((altRef === 1 ? -altVal : altVal).toFixed(1)) } : {}),
  };
}

function parseJpegExif(view: DataView): ExifGpsResult | null {
  if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
    return null;
  }

  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    const marker = view.getUint16(offset, false);
    if (marker === 0xffda || marker === 0xffd9) break; // SOS or EOI

    if ((marker & 0xff00) !== 0xff00) {
      offset += 1;
      continue;
    }

    const segmentLength = view.getUint16(offset + 2, false);
    if (segmentLength < 2) break;

    if (marker === 0xffe1 && offset + 10 <= view.byteLength) {
      const header = readAscii(view, offset + 4, 6);
      if (header === 'Exif') {
        const result = parseTiffGps(view, offset + 10);
        if (result) return result;
      }
    }

    offset += 2 + segmentLength;
  }

  return null;
}

function scanForEmbeddedExif(view: DataView): ExifGpsResult | null {
  // Scan for "Exif\0\0" followed by II*\0 or MM\0* (supports WebP EXIF chunks & HEIC/ISO BMFF boxes)
  const limit = view.byteLength - 14;
  for (let i = 0; i <= limit; i++) {
    if (
      view.getUint8(i) === 0x45 && // E
      view.getUint8(i + 1) === 0x78 && // x
      view.getUint8(i + 2) === 0x69 && // i
      view.getUint8(i + 3) === 0x66 && // f
      view.getUint8(i + 4) === 0x00 &&
      view.getUint8(i + 5) === 0x00
    ) {
      const parsed = parseTiffGps(view, i + 6);
      if (parsed) return parsed;
    }
  }

  // Fallback: check raw TIFF header directly (e.g. TIFF / DNG / raw EXIF chunk starting with II*\0 or MM\0*)
  for (let i = 0; i <= Math.min(limit, 4096); i++) {
    const b0 = view.getUint8(i);
    const b1 = view.getUint8(i + 1);
    const b2 = view.getUint8(i + 2);
    const b3 = view.getUint8(i + 3);
    if (
      (b0 === 0x49 && b1 === 0x49 && b2 === 0x2a && b3 === 0x00) ||
      (b0 === 0x4d && b1 === 0x4d && b2 === 0x00 && b3 === 0x2a)
    ) {
      const parsed = parseTiffGps(view, i);
      if (parsed) return parsed;
    }
  }

  return null;
}

export async function extractImageExifGps(file: File): Promise<ExifGpsResult | null> {
  try {
    const slice = file.slice(0, Math.min(file.size, MAX_EXIF_SCAN_BYTES));
    const buffer = await slice.arrayBuffer();
    if (buffer.byteLength < 12) return null;

    const view = new DataView(buffer);
    const jpegResult = parseJpegExif(view);
    if (jpegResult) return jpegResult;

    return scanForEmbeddedExif(view);
  } catch {
    return null;
  }
}
