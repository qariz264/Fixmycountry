import React from 'react';
import {
  Bookmark,
  Eye,
  MessageSquare,
  Share2,
  ThumbsUp
} from 'lucide-react';
import { IssueReport } from '../types';
import { DEFAULT_REPORT_PHOTO_FALLBACK } from '../utils/imageUtils';

interface ReportCardProps {
  report: IssueReport;
  onOpenDetail: (report: IssueReport) => void;
  onToggleAffected?: (reportId: string, e: React.MouseEvent) => void;
  isBookmarked?: boolean;
  onToggleBookmark?: (reportId: string, e: React.MouseEvent) => void;
  onShare?: (report: IssueReport, e: React.MouseEvent) => void;
  language?: 'en' | 'sw';
  showViews?: boolean;
  variant?: 'default' | 'whistleblower';
}

const URGENCY_TEXT_CLASS: Record<string, string> = {
  Critical: 'text-red-700',
  High: 'text-amber-700',
  Medium: 'text-slate-700',
  Low: 'text-slate-500'
};

const STATUS_TEXT_CLASS: Record<string, string> = {
  Resolved: 'text-emerald-700',
  Closed: 'text-emerald-700',
  'In Progress': 'text-amber-700',
  Assigned: 'text-sky-700',
  Acknowledged: 'text-sky-700',
  'Sent to Authority': 'text-slate-700',
  Verified: 'text-teal-700',
  Reported: 'text-slate-600'
};

export const ReportCard: React.FC<ReportCardProps> = ({
  report,
  onOpenDetail,
  onToggleAffected,
  isBookmarked = false,
  onToggleBookmark,
  onShare,
  language = 'en',
  showViews = true,
  variant = 'default'
}) => {
  const isWhistleblower =
    variant === 'whistleblower' ||
    report.sensitivityLevel === 'Corruption_PublicWhistleblower' ||
    ['Corruption & Graft', 'Bribery & Kickbacks', 'Procurement Fraud', 'Land Grabbing'].includes(
      report.category
    );

  const primaryMedia = report.photos?.[0];
  const hasMultiplePhotos = (report.photos?.length || 0) > 1;
  const formattedDate = report.createdAt
    ? new Date(report.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      })
    : '';

  const reporterLabel = isWhistleblower
    ? language === 'sw'
      ? 'Mfichua siri (Jina limefichwa)'
      : 'Anonymous whistleblower'
    : report.reporter?.isAnonymous
      ? language === 'sw'
        ? 'Raia asiyejulikana'
        : 'Anonymous citizen'
      : `@${report.reporter?.username || 'citizen'}`;

  const locationLabel = [report.location?.town, report.location?.county]
    .filter(Boolean)
    .join(', ');

  return (
    <article
      onClick={() => onOpenDetail(report)}
      className="bg-white rounded-xl border border-slate-200 hover:border-slate-300 transition-colors duration-150 cursor-pointer overflow-hidden flex flex-col justify-between group"
    >
      <div>
        {/* Media Frame */}
        <div className="relative aspect-[16/10] bg-slate-100 overflow-hidden border-b border-slate-100">
          {primaryMedia?.startsWith('data:video') ? (
            <video
              src={primaryMedia}
              controls
              onClick={(e) => e.stopPropagation()}
              className="w-full h-full object-cover"
            />
          ) : (
            <img
              src={primaryMedia || DEFAULT_REPORT_PHOTO_FALLBACK}
              alt={report.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.src !== DEFAULT_REPORT_PHOTO_FALLBACK) {
                  img.src = DEFAULT_REPORT_PHOTO_FALLBACK;
                }
              }}
            />
          )}

          {onToggleBookmark && (
            <button
              type="button"
              aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark report'}
              onClick={(e) => onToggleBookmark(report.id, e)}
              className={`absolute top-3 right-3 p-2 rounded-lg transition-colors ${
                isBookmarked
                  ? 'bg-slate-900 text-white'
                  : 'bg-white/90 text-slate-700 hover:bg-white'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}

          {hasMultiplePhotos && (
            <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded bg-slate-900/75 text-white text-[11px] font-medium tabular-nums">
              1 / {report.photos.length}
            </span>
          )}
        </div>

        {/* Content */}
        <div className="p-5 space-y-3">
          {/* Unboxed Metadata Line */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-slate-800">{report.category}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium ${URGENCY_TEXT_CLASS[report.urgency] || 'text-slate-700'}`}>
              {report.urgency}
            </span>
            {formattedDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{formattedDate}</span>
              </>
            )}
          </div>

          {/* Title & Description */}
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-slate-900 leading-snug line-clamp-2 group-hover:text-teal-800 transition-colors">
              {report.title}
            </h3>
            <p className="text-[13px] text-slate-600 leading-relaxed line-clamp-2">
              {report.description}
            </p>
          </div>

          {/* Structured Registry Details */}
          <dl className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-400 shrink-0">
                {language === 'sw' ? 'Eneo' : 'Location'}
              </dt>
              <dd className="text-slate-700 font-medium truncate text-right">
                {locationLabel || 'Kenya'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-400 shrink-0">
                {language === 'sw' ? 'Mamlaka' : 'Assigned to'}
              </dt>
              <dd className="text-slate-700 font-medium truncate text-right">
                {report.authority?.name || 'Local Authority'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-400 shrink-0">
                {language === 'sw' ? 'Hali' : 'Status'}
              </dt>
              <dd className={`font-semibold text-right ${STATUS_TEXT_CLASS[report.status] || 'text-slate-700'}`}>
                {report.status}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">
              <dt className="text-slate-400 shrink-0">
                {language === 'sw' ? 'Kumbukumbu' : 'Reference'}
              </dt>
              <dd className="font-mono text-[11px] text-slate-500 tabular-nums truncate text-right">
                {report.referenceNumber}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between gap-3 bg-white">
        {onToggleAffected ? (
          <button
            type="button"
            onClick={(e) => onToggleAffected(report.id, e)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 text-xs font-medium transition-colors tabular-nums whitespace-nowrap shrink-0"
          >
            <ThumbsUp className="w-3.5 h-3.5 text-slate-500" />
            <span>
              {report.affectedCount || 0}{' '}
              {language === 'sw' ? 'Walioathiriwa' : 'Affected'}
            </span>
          </button>
        ) : (
          <span className="text-xs text-slate-500 truncate">{reporterLabel}</span>
        )}

        <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums shrink-0">
          {showViews && (
            <span className="inline-flex items-center gap-1" title="Views">
              <Eye className="w-3.5 h-3.5 text-slate-400" />
              <span>{report.views || 0}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1" title="Comments">
            <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
            <span>{report.comments?.length || 0}</span>
          </span>
          {onShare && (
            <button
              type="button"
              aria-label="Share report"
              onClick={(e) => onShare(report, e)}
              className="p-1 text-slate-400 hover:text-slate-700 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
