import { motion } from 'framer-motion';
import { AlertTriangle, Check, Download, Eye, ListPlus, Lock, Play } from 'lucide-react';
import { CatalogItem, CustomListMeta, WatchStatus } from '../types/cinephile';
import { useTmdbMeta } from '../hooks/useTmdbMeta';
import { getListConfig } from '../lib/constants';
import {
  getProgressRatio,
  isItemDownloaded,
  parseDetails,
  parseDownloaded,
  parseReleaseYear,
} from '../lib/parsers';
import { PosterArt } from './PosterArt';

interface PosterCardProps {
  item: CatalogItem;
  customLists?: Record<string, CustomListMeta>;
  onSelect: (item: CatalogItem) => void;
  onQuickStatus: (item: CatalogItem, nextStatus: WatchStatus) => void;
  onQuickDownload?: (item: CatalogItem) => void;
  onIncrementEpisode?: (item: CatalogItem) => void;
  showProgressBar?: boolean;
  showFranchiseLabel?: boolean;
  queueRank?: number;
  skippedCount?: number;
  className?: string;
}

export function PosterCard({
  item,
  customLists,
  onSelect,
  onQuickStatus,
  onQuickDownload,
  onIncrementEpisode,
  showProgressBar = false,
  showFranchiseLabel = false,
  queueRank,
  skippedCount = 0,
  className = '',
}: PosterCardProps) {
  const tmdb = useTmdbMeta(item);
  const { displayYear } = parseReleaseYear(item.releaseDate);
  const parsedDetails = parseDetails(item.details, item.format);
  const downloadInfo = parseDownloaded(item.downloaded, item.format, item.details);
  const isDownloaded = isItemDownloaded(item);
  const ratio = getProgressRatio(item);
  const listConfig = getListConfig(item.tab, customLists);
  const canIncrementEp =
    item.status === 'Watching' &&
    item.format === 'Series' &&
    parsedDetails.episodeCount > 0 &&
    Boolean(onIncrementEpisode);

  const nextQuickStatus: WatchStatus =
    item.status === 'Watched'
      ? 'Unwatched'
      : item.status === 'Watching'
        ? 'Watched'
        : item.status === 'To-Watch'
          ? 'Watching'
          : 'To-Watch';

  return (
    <motion.article layout className={`group relative flex flex-col ${className}`}>
      <motion.div
        layoutId={`poster-${item.id}`}
        onClick={() => onSelect(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(item);
          }
        }}
        role="button"
        tabIndex={0}
        aria-label={`Open ${item.title} (${item.status})`}
        className="relative aspect-[2/3] w-full overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 group-hover:border-[var(--border-strong)] group-hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        <div
          className={`h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.04] ${
            item.status === 'Unwatched' ? 'brightness-[0.94] group-hover:brightness-100' : ''
          }`}
        >
          <PosterArt
            title={item.title}
            franchise={item.tab}
            customLists={customLists}
            posterUrl={tmdb?.posterUrl}
            releaseDate={item.releaseDate}
            details={item.details}
            format={item.format}
          />
        </div>

        {/* Quiet overlay chips strictly on media surface */}
        {item.status === 'Watching' && (
          <div className="absolute top-2 left-2 z-10 rounded-sm bg-[#E29E48] px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-[#0E1117]">
            Watching
          </div>
        )}
        {item.status === 'To-Watch' && (
          <div className="absolute top-2 left-2 z-10 rounded-sm bg-[#0E1117]/80 backdrop-blur-sm border border-white/15 px-2 py-0.5 font-mono text-[9px] font-medium text-[#EEE9DF] tabular-nums">
            {queueRank ? `#${String(queueRank).padStart(2, '0')}` : 'Queued'}
          </div>
        )}

        {/* Corner status icons */}
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1">
          {skippedCount > 0 && item.status !== 'Watched' && (
            <div
              className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#0E1117]/80 backdrop-blur-sm border border-[#E09348]/40 text-[#E09348]"
              aria-label={`${skippedCount} earlier unwatched in ${listConfig.shortLabel}`}
              title={`${skippedCount} earlier unwatched in ${listConfig.shortLabel}`}
            >
              <AlertTriangle className="h-3 w-3 stroke-[2]" />
            </div>
          )}
          {downloadInfo.state !== 'none' && (
            <div
              className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#0E1117]/80 backdrop-blur-sm border border-[#6BA7D6]/40 text-[#6BA7D6]"
              aria-label={downloadInfo.label}
              title={downloadInfo.label}
            >
              <Download className="h-3 w-3 stroke-[2]" />
            </div>
          )}
          {item.status === 'Watched' && (
            <div
              className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#5FB38A] text-[#0E1117]"
              aria-label="Watched"
              title="Watched"
            >
              <Check className="h-3 w-3 stroke-[2.5]" />
            </div>
          )}
        </div>

        {/* Smooth midnight hover overlay with quick actions */}
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-end bg-gradient-to-t from-[#0E1117]/95 via-[#0E1117]/55 to-transparent p-3 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          <p className="font-mono text-[10px] text-[#EEE9DF]/75 tabular-nums">
            {showFranchiseLabel ? `${item.tab} · ` : ''}
            {item.duration && item.duration !== 'TBD' ? item.duration : item.format}
          </p>
          {parsedDetails.displayLabel && (
            <p className="mt-0.5 font-mono text-[10px] text-[#E29E48] tabular-nums">
              {parsedDetails.displayLabel}
            </p>
          )}

          <div className="mt-2.5 flex items-center gap-1.5">
            {canIncrementEp && onIncrementEpisode ? (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onIncrementEpisode(item);
                  }}
                  title={`Log episode ${Math.min(parsedDetails.episodeCount, (item.progress || 0) + 1)} of ${parsedDetails.episodeCount}`}
                  className="pointer-events-auto inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-md bg-[#E29E48] px-2 text-[11px] font-semibold text-[#0E1117] transition-opacity hover:opacity-90 whitespace-nowrap tabular-nums"
                >
                  +1 Ep
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickStatus(item, 'Watched');
                  }}
                  aria-label="Mark watched"
                  title="Mark watched"
                  className="pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#EEE9DF] text-[#0E1117] transition-colors hover:bg-[#5FB38A]"
                >
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickStatus(item, nextQuickStatus);
                }}
                title={
                  item.status === 'To-Watch' && !isDownloaded
                    ? 'Download required before watching'
                    : undefined
                }
                className={`pointer-events-auto inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  item.status === 'To-Watch' && !isDownloaded
                    ? 'border border-[#E29E48]/60 bg-[#0E1117]/85 text-[#E29E48] hover:bg-[#E29E48] hover:text-[#0E1117]'
                    : 'bg-[#EEE9DF] text-[#0E1117] hover:bg-[#E29E48]'
                }`}
              >
                {item.status === 'Watched' ? (
                  <>
                    <Eye className="h-3 w-3" />
                    Unmark
                  </>
                ) : item.status === 'Watching' ? (
                  <>
                    <Check className="h-3 w-3" />
                    Watched
                  </>
                ) : item.status === 'To-Watch' ? (
                  isDownloaded ? (
                    <>
                      <Play className="h-2.5 w-2.5 fill-current" />
                      Watch
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" />
                      DL First
                    </>
                  )
                ) : (
                  <>
                    <ListPlus className="h-3 w-3" />
                    Queue
                  </>
                )}
              </button>
            )}

            {onQuickDownload && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickDownload(item);
                }}
                aria-label={
                  downloadInfo.state === 'all' ? 'Remove downloaded flag' : 'Mark as downloaded'
                }
                title={
                  downloadInfo.state === 'all'
                    ? 'Downloaded — click to clear'
                    : item.format === 'Series'
                      ? 'Mark whole series downloaded'
                      : 'Mark downloaded'
                }
                className={`pointer-events-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  downloadInfo.state === 'all'
                    ? 'border-[#6BA7D6] bg-[#6BA7D6] text-[#0E1117]'
                    : downloadInfo.state === 'partial'
                      ? 'border-[#6BA7D6]/70 bg-[#0E1117]/80 text-[#6BA7D6]'
                      : 'border-white/25 bg-[#0E1117]/70 text-[#EEE9DF] hover:border-white/60'
                }`}
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Amber bottom progress track */}
        {(showProgressBar || item.status === 'Watching') && (
          <div className="absolute inset-x-0 bottom-0 z-10 h-[3px] bg-black/50">
            <div
              className="h-full bg-[#E29E48] transition-all duration-500"
              style={{ width: `${Math.max(ratio * 100, 6)}%` }}
            />
          </div>
        )}
      </motion.div>

      {/* Clean unboxed caption below poster */}
      <div className="mt-2.5 min-w-0 px-0.5">
        <p className="truncate text-[13px] font-semibold leading-snug text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
          {item.title}
        </p>
        <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
          {showFranchiseLabel ? `${item.tab} · ` : ''}
          {displayYear}
          {item.status === 'Watching' && item.format === 'Series' && parsedDetails.episodeCount > 0
            ? ` · Ep ${item.progress}/${parsedDetails.episodeCount}`
            : ''}
        </p>
      </div>
    </motion.article>
  );
}
