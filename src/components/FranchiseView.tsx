import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  Check,
  CheckSquare,
  Download,
  LayoutGrid,
  List,
  Plus,
  Search,
  Settings2,
  Square,
  Star,
  X,
} from 'lucide-react';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  WatchStatus,
} from '../types/cinephile';
import {
  FORMAT_OPTIONS,
  getListConfig,
  STATUS_OPTIONS,
} from '../lib/constants';
import {
  computeEntryMinutes,
  formatRating,
  formatShortDate,
  getEarlierUnwatched,
  getProgressRatio,
  parseDetails,
  parseDownloaded,
  parseReleaseYear,
  parseTags,
} from '../lib/parsers';
import { AnimatedCounter } from './AnimatedCounter';
import { PosterCard } from './PosterCard';
import { EmptyState } from './EmptyState';
import { useTmdbMeta } from '../hooks/useTmdbMeta';
import { PosterArt } from './PosterArt';

interface FranchiseViewProps {
  franchise: FranchiseId;
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  items: CatalogItem[];
  onSelectList: (listId: FranchiseId) => void;
  onOpenCreateList: () => void;
  onOpenManageLists: () => void;
  onSelectItem: (item: CatalogItem) => void;
  onQuickStatus: (item: CatalogItem, status: WatchStatus) => void;
  onQuickDownload: (item: CatalogItem) => void;
  onIncrementEpisode: (item: CatalogItem) => void;
  onReorderInList?: (item: CatalogItem, delta: -1 | 1) => void;
  onBatchDownload: (ids: string[], downloadedValue: string) => void;
  onBatchQueue: (ids: string[]) => void;
  onBatchWatched: (ids: string[]) => void;
  onBatchMove: (ids: string[], targetList: FranchiseId) => void;
  onOpenAddTitle: (defaultFranchise: FranchiseId) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

function TimelineRow({
  item,
  customLists,
  onSelect,
  onQuickStatus,
  onQuickDownload,
  skippedCount,
  canReorder,
  isFirst,
  isLast,
  onMoveOrder,
}: {
  item: CatalogItem;
  customLists: Record<string, CustomListMeta>;
  onSelect: (item: CatalogItem) => void;
  onQuickStatus: (item: CatalogItem, status: WatchStatus) => void;
  onQuickDownload: (item: CatalogItem) => void;
  skippedCount: number;
  canReorder?: boolean;
  isFirst?: boolean;
  isLast?: boolean;
  onMoveOrder?: (delta: -1 | 1) => void;
}) {
  const tmdb = useTmdbMeta(item);
  const { displayYear } = parseReleaseYear(item.releaseDate);
  const parsedDetails = parseDetails(item.details, item.format);
  const downloadInfo = parseDownloaded(item.downloaded, item.format, item.details);
  const ratio = getProgressRatio(item);

  return (
    <div
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      role="button"
      tabIndex={0}
      className="group flex items-center gap-4 border-b border-[var(--border)] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-[var(--surface-elevated)]/65"
    >
      <div className="w-8 shrink-0 font-mono text-xs text-[var(--text-subtle)] tabular-nums">
        {String(item.slNo).padStart(2, '0')}
      </div>

      <div className="h-16 w-[44px] shrink-0 overflow-hidden rounded-sm border border-[var(--border)] bg-[var(--surface-elevated)]">
        <PosterArt
          title={item.title}
          franchise={item.tab}
          customLists={customLists}
          posterUrl={tmdb?.posterUrl}
          releaseDate={item.releaseDate}
          format={item.format}
          details={item.details}
          className="!p-1"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h4 className="truncate font-display text-lg font-medium leading-tight text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
            {item.title}
          </h4>
          {item.status === 'Watching' && (
            <span className="font-mono text-[10px] font-medium text-[var(--accent)]">
              Watching
            </span>
          )}
          {item.status === 'To-Watch' && (
            <span className="font-mono text-[10px] text-[var(--text-muted)]">
              Queued
            </span>
          )}
          {skippedCount > 0 && (item.status === 'To-Watch' || item.status === 'Watching') && (
            <span
              title={`${skippedCount} earlier unwatched in ${item.tab}`}
              className="inline-flex items-center gap-1 font-mono text-[10px] text-[var(--signal-warn)]"
            >
              <AlertTriangle className="h-3 w-3" />
              {skippedCount} skipped
            </span>
          )}
        </div>

        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
          <span>{item.format}</span>
          <span aria-hidden="true">·</span>
          <span>{displayYear}</span>
          {item.duration && item.duration !== 'TBD' && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.duration}</span>
            </>
          )}
          {parsedDetails.displayLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{parsedDetails.displayLabel}</span>
            </>
          )}
          {item.status !== 'Unwatched' &&
            (item.format === 'Series' ? (
              item.dateStarted && item.dateWatched ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--text-subtle)]">
                    {formatShortDate(item.dateStarted)} – {formatShortDate(item.dateWatched)}
                  </span>
                </>
              ) : item.dateStarted && item.status === 'Watching' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--text-subtle)]">
                    Started {formatShortDate(item.dateStarted)}
                  </span>
                </>
              ) : item.dateWatched ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--text-subtle)]">
                    Finished {formatShortDate(item.dateWatched)}
                  </span>
                </>
              ) : null
            ) : item.dateWatched ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--text-subtle)]">
                  Watched {formatShortDate(item.dateWatched)}
                </span>
              </>
            ) : null)}
        </div>

        {item.status === 'Watching' && item.format === 'Series' && (
          <div className="mt-2 h-[2px] max-w-[180px] overflow-hidden rounded-full bg-[var(--border-strong)]">
            <div
              className="h-full bg-[var(--accent)]"
              style={{ width: `${Math.max(ratio * 100, 6)}%` }}
            />
          </div>
        )}
      </div>

      {item.rating > 0 && (
        <div className="hidden sm:flex items-center gap-1 font-mono text-xs font-medium text-[var(--text)] tabular-nums">
          <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />
          {formatRating(item.rating)}
        </div>
      )}

      {canReorder && onMoveOrder && (
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={isFirst}
            onClick={(e) => {
              e.stopPropagation();
              onMoveOrder(-1);
            }}
            aria-label={`Move ${item.title} earlier in watch order`}
            title="Move earlier in watch order"
            className="flex h-8 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-30 disabled:pointer-events-none"
          >
            <ArrowUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={isLast}
            onClick={(e) => {
              e.stopPropagation();
              onMoveOrder(1);
            }}
            aria-label={`Move ${item.title} later in watch order`}
            title="Move later in watch order"
            className="flex h-8 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-30 disabled:pointer-events-none"
          >
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onQuickDownload(item);
        }}
        aria-label={downloadInfo.label}
        title={downloadInfo.label}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
          downloadInfo.state === 'all'
            ? 'border-[var(--signal-download)] bg-[var(--signal-download)] text-[#0E1117]'
            : downloadInfo.state === 'partial'
              ? 'border-[var(--signal-download)] text-[var(--signal-download)]'
              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
        }`}
      >
        <Download className="h-3.5 w-3.5" />
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onQuickStatus(item, item.status === 'Watched' ? 'Unwatched' : 'Watched');
        }}
        aria-label={item.status === 'Watched' ? 'Mark unwatched' : 'Mark watched'}
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border transition-colors ${
          item.status === 'Watched'
            ? 'border-[var(--signal-watched)] bg-[var(--signal-watched)] text-[#0E1117]'
            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
        }`}
      >
        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
      </button>
    </div>
  );
}

export function FranchiseView({
  franchise,
  listNames,
  customLists,
  items,
  onSelectList,
  onOpenCreateList,
  onOpenManageLists,
  onSelectItem,
  onQuickStatus,
  onQuickDownload,
  onIncrementEpisode,
  onReorderInList,
  onBatchDownload,
  onBatchQueue,
  onBatchWatched,
  onBatchMove,
  onOpenAddTitle,
  searchInputRef,
}: FranchiseViewProps) {
  const config = getListConfig(franchise, customLists);
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All');
  const [formatFilter, setFormatFilter] = useState<(typeof FORMAT_OPTIONS)[number]>('All');
  const [downloadedOnly, setDownloadedOnly] = useState(false);
  const [eraFilter, setEraFilter] = useState<string>('All');
  const [tagFilter, setTagFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [sortMode, setSortMode] = useState<'watch' | 'release'>('watch');
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchMoveTarget, setBatchMoveTarget] = useState<string>('');

  const franchiseItems = useMemo(
    () => items.filter((i) => i.tab === franchise),
    [items, franchise]
  );

  const tabSortedItems = useMemo(
    () => [...franchiseItems].sort((a, b) => a.watchOrder - b.watchOrder),
    [franchiseItems]
  );

  const availableTags = useMemo(() => {
    const map = new Map<string, string>();
    franchiseItems.forEach((i) => {
      parseTags(i.tags).forEach((t) => {
        const k = t.toLowerCase();
        if (!map.has(k)) map.set(k, t);
      });
    });
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [franchiseItems]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const otherLists = useMemo(
    () => listNames.filter((n) => n !== franchise),
    [listNames, franchise]
  );

  const namedEras = useMemo(() => {
    return Array.from(
      new Set(
        franchiseItems
          .map((i) => i.era?.trim() || '')
          .filter((e) => e !== '' && e !== 'General')
      )
    );
  }, [franchiseItems]);

  const hasEras = namedEras.length > 0;

  const eras = useMemo(() => {
    if (!hasEras) return ['All'];
    return ['All', ...namedEras];
  }, [hasEras, namedEras]);

  const stats = useMemo(() => {
    const total = franchiseItems.length;
    const watched = franchiseItems.filter((i) => i.status === 'Watched').length;
    const remaining = total - watched;
    const remainingMinutes = franchiseItems
      .filter((i) => i.status !== 'Watched')
      .reduce((acc, i) => acc + (computeEntryMinutes(i) || 0), 0);
    return {
      total,
      watched,
      remaining,
      remainingHours: Math.round((remainingMinutes / 60) * 10) / 10,
      ratio: total > 0 ? watched / total : 0,
    };
  }, [franchiseItems]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = franchiseItems.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (formatFilter !== 'All' && item.format !== formatFilter) return false;
      if (downloadedOnly) {
        const d = parseDownloaded(item.downloaded, item.format, item.details);
        if (d.state === 'none') return false;
      }
      if (eraFilter !== 'All' && (item.era?.trim() || '') !== eraFilter) return false;
      if (tagFilter !== 'All') {
        const itemTags = parseTags(item.tags).map((t) => t.toLowerCase());
        if (!itemTags.includes(tagFilter.toLowerCase())) return false;
      }
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.notes.toLowerCase().includes(q) &&
        !(item.era || '').toLowerCase().includes(q) &&
        !(item.tags || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'watch') return a.watchOrder - b.watchOrder;
      const ya = parseReleaseYear(a.releaseDate).year ?? 9999;
      const yb = parseReleaseYear(b.releaseDate).year ?? 9999;
      if (ya !== yb) return ya - yb;
      return a.watchOrder - b.watchOrder;
    });
  }, [franchiseItems, statusFilter, formatFilter, downloadedOnly, eraFilter, tagFilter, query, sortMode]);

  const groupedByEra = useMemo(() => {
    const map = new Map<string, CatalogItem[]>();
    filtered.forEach((item) => {
      const cleaned = item.era?.trim() || '';
      const key = cleaned && cleaned !== 'General' ? cleaned : 'Other';
      const arr = map.get(key) || [];
      arr.push(item);
      map.set(key, arr);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const clearFilters = () => {
    setStatusFilter('All');
    setFormatFilter('All');
    setDownloadedOnly(false);
    setEraFilter('All');
    setTagFilter('All');
    setQuery('');
  };

  const hasActiveFilters =
    statusFilter !== 'All' ||
    formatFilter !== 'All' ||
    downloadedOnly ||
    eraFilter !== 'All' ||
    tagFilter !== 'All' ||
    query.trim() !== '';

  const canReorderList = Boolean(
    onReorderInList &&
      viewMode === 'timeline' &&
      sortMode === 'watch' &&
      !hasActiveFilters &&
      tabSortedItems.length > 1
  );

  return (
    <div className="min-h-screen">
      {/* Widescreen Atmospheric Collection Banner */}
      <section className="relative overflow-hidden border-b border-[var(--border)] bg-[#0E1117]">
        <div className="absolute inset-0">
          <img
            src={config.backdrop}
            alt={config.label}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover opacity-40"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(14,17,23,0.95) 0%, rgba(14,17,23,0.72) 55%, rgba(14,17,23,0.5) 100%), linear-gradient(180deg, rgba(14,17,23,0.55) 0%, #0E1117 100%)',
            }}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-[1440px] px-5 pt-24 pb-9 sm:px-8 sm:pt-28 sm:pb-11 lg:px-12">
          {/* Collection switcher tabs */}
          <div className="mb-8 flex items-center gap-5 overflow-x-auto border-b border-white/12 pb-3 text-xs font-medium">
            {listNames.map((id) => {
              const lc = getListConfig(id, customLists);
              const active = id === franchise;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectList(id)}
                  className={`relative shrink-0 whitespace-nowrap pb-1 transition-colors ${
                    active ? 'text-[#E29E48] font-semibold' : 'text-[#EEE9DF]/65 hover:text-[#EEE9DF]'
                  }`}
                >
                  {lc.shortLabel}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[13px] h-[2px] rounded-full bg-[#E29E48]" />
                  )}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onOpenCreateList}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pb-1 text-[#E29E48] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              New
            </button>
            <button
              type="button"
              onClick={onOpenManageLists}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap pb-1 text-[#EEE9DF]/65 hover:text-[#EEE9DF]"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Manage
            </button>
          </div>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#E29E48]">
                Collection
              </p>
              <h1 className="mt-2 font-display text-[clamp(2.4rem,5vw,4rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#EEE9DF]">
                {config.label}
              </h1>
              <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-[#EEE9DF]/75">
                {config.tagline}
              </p>
            </div>

            <div className="flex items-stretch divide-x divide-white/15 overflow-hidden rounded-lg border border-white/15 bg-[#0E1117]/65 backdrop-blur-sm font-mono tabular-nums shrink-0">
              <div className="px-4 py-3 sm:px-5">
                <div className="font-display text-2xl sm:text-3xl font-medium leading-none text-[#EEE9DF]">
                  <AnimatedCounter value={stats.watched} />
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[#EEE9DF]/60">
                  Watched
                </div>
              </div>
              <div className="px-4 py-3 sm:px-5">
                <div className="font-display text-2xl sm:text-3xl font-medium leading-none text-[#EEE9DF]">
                  <AnimatedCounter value={stats.remaining} />
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[#EEE9DF]/60">
                  Remaining
                </div>
              </div>
              <div className="px-4 py-3 sm:px-5">
                <div className="font-display text-2xl sm:text-3xl font-medium leading-none text-[#EEE9DF]">
                  <AnimatedCounter
                    value={stats.remainingHours}
                    decimals={stats.remainingHours < 10 ? 1 : 0}
                    suffix="h"
                  />
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[#EEE9DF]/60">
                  Hours Left
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Amber bottom completion track */}
        <div className="relative z-10 h-[3px] w-full bg-white/10">
          <div
            className="h-full bg-[#E29E48] transition-all duration-500"
            style={{ width: `${Math.round(stats.ratio * 100)}%` }}
          />
        </div>
      </section>

      {/* Sticky Translucent Filter Toolbar */}
      <div className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-5 py-3 sm:px-8 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
              {STATUS_OPTIONS.map((status) => {
                const active = statusFilter === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-md px-2.5 py-1.5 whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                        : 'text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]'
                    }`}
                  >
                    {status}
                  </button>
                );
              })}

              <span aria-hidden="true" className="mx-1 h-4 w-px bg-[var(--border)]" />

              <button
                type="button"
                onClick={() => setDownloadedOnly((d) => !d)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 whitespace-nowrap transition-colors ${
                  downloadedOnly
                    ? 'border-[var(--signal-download)] bg-[var(--signal-download)]/15 text-[var(--signal-download)] font-medium'
                    : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--surface)] hover:text-[var(--text)]'
                }`}
              >
                <Download className="h-3.5 w-3.5" />
                Downloaded
              </button>

              <span aria-hidden="true" className="mx-1 hidden h-4 w-px bg-[var(--border)] xl:inline-block" />

              <div className="hidden xl:flex items-center gap-2 font-mono text-[11px]">
                {FORMAT_OPTIONS.map((fmt) => {
                  const active = formatFilter === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setFormatFilter(fmt)}
                      className={`rounded-sm px-2 py-1 whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[var(--surface-elevated)] text-[var(--accent)] font-medium'
                          : 'text-[var(--text-subtle)] hover:text-[var(--text)]'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter titles…"
                  className="h-8 w-36 sm:w-44 rounded-md border border-[var(--border)] bg-[var(--surface)] pr-7 pl-8 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear filter"
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              {hasEras && (
                <select
                  aria-label="Filter by era or phase"
                  value={eraFilter}
                  onChange={(e) => setEraFilter(e.target.value)}
                  className="h-8 max-w-[168px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {eras.map((era) => (
                    <option key={era} value={era}>
                      {era === 'All' ? 'All Eras' : era}
                    </option>
                  ))}
                </select>
              )}

              {availableTags.length > 0 && (
                <select
                  aria-label="Filter by tag"
                  value={tagFilter}
                  onChange={(e) => setTagFilter(e.target.value)}
                  className="h-8 max-w-[140px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="All">All Tags</option>
                  {availableTags.map((tag) => (
                    <option key={tag} value={tag}>
                      #{tag}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => {
                  setSelectMode((v) => !v);
                  setSelectedIds([]);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  selectMode
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                }`}
              >
                <CheckSquare className="h-3.5 w-3.5" />
                {selectMode ? 'Done' : 'Select'}
              </button>

              <button
                type="button"
                onClick={() => setSortMode((s) => (s === 'watch' ? 'release' : 'watch'))}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap"
              >
                <ArrowDownUp className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                {sortMode === 'watch' ? 'Watch Order' : 'Release Year'}
              </button>

              <div className="flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-label="Poster grid view"
                  className={`flex h-7 w-7 items-center justify-center rounded-sm transition-colors ${
                    viewMode === 'grid'
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  aria-label="Timeline ledger view"
                  className={`flex h-7 w-7 items-center justify-center rounded-sm transition-colors ${
                    viewMode === 'timeline'
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 overflow-x-auto pb-0.5 font-mono text-[11px] xl:hidden">
            {FORMAT_OPTIONS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`shrink-0 transition-colors ${
                  formatFilter === fmt
                    ? 'text-[var(--accent)] font-semibold'
                    : 'text-[var(--text-subtle)] hover:text-[var(--text)]'
                }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="mx-auto max-w-[1440px] px-5 pt-9 sm:px-8 lg:px-12">
        {filtered.length === 0 ? (
          <EmptyState
            title={franchiseItems.length === 0 ? `${config.label} is ready` : 'No matching titles'}
            description={
              franchiseItems.length === 0
                ? 'Add your first film or series here, or transfer titles into this collection from another list.'
                : 'Try adjusting your status, format, or era filters—or catalogue a new release.'
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenAddTitle(franchise)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-contrast)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add to {config.shortLabel}
                </button>
              </div>
            }
          />
        ) : viewMode === 'grid' ? (
          <motion.div
            layout
            className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6"
          >
            {filtered.map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <div key={item.id} className="relative">
                  <PosterCard
                    item={item}
                    customLists={customLists}
                    onSelect={selectMode ? () => toggleSelect(item.id) : onSelectItem}
                    onQuickStatus={onQuickStatus}
                    onQuickDownload={onQuickDownload}
                    onIncrementEpisode={onIncrementEpisode}
                    skippedCount={
                      item.status === 'To-Watch' || item.status === 'Watching'
                        ? getEarlierUnwatched(item, items).length
                        : 0
                    }
                    className={
                      selectMode && checked ? 'rounded-md ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]' : ''
                    }
                  />
                  {selectMode && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSelect(item.id);
                      }}
                      aria-label={checked ? `Deselect ${item.title}` : `Select ${item.title}`}
                      className={`absolute top-2 left-2 z-20 flex h-7 w-7 items-center justify-center rounded-md border shadow-md transition-colors ${
                        checked
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'border-white/40 bg-[#0E1117]/80 text-[#EEE9DF]'
                      }`}
                    >
                      {checked ? <CheckSquare className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              );
            })}
          </motion.div>
        ) : !hasEras ? (
          <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {filtered.map((item, idx) => (
              <TimelineRow
                key={item.id}
                item={item}
                customLists={customLists}
                onSelect={onSelectItem}
                onQuickStatus={onQuickStatus}
                onQuickDownload={onQuickDownload}
                skippedCount={getEarlierUnwatched(item, items).length}
                canReorder={canReorderList}
                isFirst={idx === 0}
                isLast={idx === filtered.length - 1}
                onMoveOrder={(delta) => onReorderInList?.(item, delta)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-10">
            {groupedByEra.map(([eraName, eraItems]) => {
              const allInEra = franchiseItems.filter((i) => {
                const cleaned = i.era?.trim() || '';
                const key = cleaned && cleaned !== 'General' ? cleaned : 'Other';
                return key === eraName;
              });
              const doneInEra = allInEra.filter((i) => i.status === 'Watched').length;
              const pct = allInEra.length > 0 ? Math.round((doneInEra / allInEra.length) * 100) : 0;

              return (
                <section key={eraName}>
                  <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h3 className="font-display text-2xl font-medium text-[var(--text)]">
                        {eraName}
                      </h3>
                      <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {doneInEra} of {allInEra.length} watched · {pct}%
                      </p>
                    </div>
                    <div className="h-[3px] w-full overflow-hidden rounded-full bg-[var(--border-strong)] sm:w-44">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: pct / 100 }}
                        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                        style={{ transformOrigin: 'left center' }}
                        className="h-full w-full bg-[var(--accent)]"
                      />
                    </div>
                  </div>
                  <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                    {eraItems.map((item) => {
                      const listIdx = tabSortedItems.findIndex((x) => x.id === item.id);
                      return (
                        <TimelineRow
                          key={item.id}
                          item={item}
                          customLists={customLists}
                          onSelect={onSelectItem}
                          onQuickStatus={onQuickStatus}
                          onQuickDownload={onQuickDownload}
                          skippedCount={getEarlierUnwatched(item, items).length}
                          canReorder={canReorderList}
                          isFirst={listIdx <= 0}
                          isLast={listIdx === tabSortedItems.length - 1}
                          onMoveOrder={(delta) => onReorderInList?.(item, delta)}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Multi-select batch action bar */}
      {selectMode && selectedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-16 z-40 mx-auto max-w-4xl px-4 lg:bottom-6">
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--surface)]/95 p-3 shadow-2xl shadow-black/50 backdrop-blur-md">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="font-mono font-semibold text-[var(--accent)] tabular-nums">
                {selectedIds.length} selected
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds(filtered.map((i) => i.id))}
                className="text-[var(--text-muted)] hover:text-[var(--text)] hover:underline"
              >
                All ({filtered.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-[var(--text-muted)] hover:text-[var(--text)] hover:underline"
              >
                Clear
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onBatchQueue(selectedIds);
                  setSelectedIds([]);
                }}
                className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
              >
                Queue
              </button>
              <button
                type="button"
                onClick={() => {
                  onBatchDownload(selectedIds, 'All');
                  setSelectedIds([]);
                }}
                className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--signal-download)] hover:border-[var(--signal-download)]"
              >
                Download
              </button>
              <button
                type="button"
                onClick={() => {
                  onBatchDownload(selectedIds, '');
                  setSelectedIds([]);
                }}
                className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)]"
              >
                Clear DL
              </button>
              <button
                type="button"
                onClick={() => {
                  onBatchWatched(selectedIds);
                  setSelectedIds([]);
                }}
                className="h-8 rounded-md bg-[var(--signal-watched)] px-2.5 text-xs font-semibold text-[#0E1117]"
              >
                Watched
              </button>
              {otherLists.length > 0 && (
                <div className="flex items-center gap-1">
                  <select
                    aria-label="Move selected to list"
                    value={batchMoveTarget || otherLists[0]}
                    onChange={(e) => setBatchMoveTarget(e.target.value)}
                    className="h-8 max-w-[120px] rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)]"
                  >
                    {otherLists.map((name) => (
                      <option key={name} value={name}>
                        {getListConfig(name, customLists).shortLabel}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      onBatchMove(selectedIds, batchMoveTarget || otherLists[0]);
                      setSelectedIds([]);
                    }}
                    className="h-8 rounded-md bg-[var(--accent)] px-2.5 text-xs font-semibold text-[var(--accent-contrast)]"
                  >
                    Move
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
