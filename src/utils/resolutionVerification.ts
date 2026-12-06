import { IssueReport } from '../types';

export interface ResolutionAiVerificationResult {
  verified: boolean;
  confidence: number;
  observedState: string;
  reason: string;
}

export function isUploadedRasterImage(url: string): boolean {
  const trimmed = (url || '').trim();
  return (
    /^data:image\/(jpeg|jpg|png|webp|gif|bmp|avif);base64,/i.test(trimmed) &&
    trimmed.length > 100
  );
}

export async function verifyResolutionImageWithAi(
  report: IssueReport,
  resolutionImage: string,
  resolverNote: string
): Promise<ResolutionAiVerificationResult> {
  if (!isUploadedRasterImage(resolutionImage)) {
    throw new Error('Please upload an image of the resolved case from your device first.');
  }

  const beforePhoto = report.photos?.find((p) => isUploadedRasterImage(p)) || '';
  if (beforePhoto && beforePhoto.trim() === resolutionImage.trim()) {
    throw new Error(
      'This is the same photo from the original complaint. Please upload a new photo showing the resolved issue.'
    );
  }

  const locationText = [
    report.location?.address,
    report.location?.town,
    report.location?.ward,
    report.location?.county
  ]
    .filter(Boolean)
    .join(', ');

  const res = await fetch('/api/ai/verify-resolution', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      reportTitle: report.title,
      reportDescription: report.description,
      category: report.category,
      locationText,
      beforePhoto,
      resolutionImage,
      resolverNote
    })
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(
      data?.error || data?.reason || 'AI verification could not be completed. Please try again.'
    );
  }

  return {
    verified: Boolean(data?.verified),
    confidence: typeof data?.confidence === 'number' ? data.confidence : 0,
    observedState: typeof data?.observedState === 'string' ? data.observedState : '',
    reason:
      typeof data?.reason === 'string' && data.reason.trim()
        ? data.reason.trim()
        : data?.verified
          ? 'The uploaded photo confirms the reported issue has been resolved.'
          : 'The uploaded photo does not confirm that the reported issue has been resolved.'
  };
}
