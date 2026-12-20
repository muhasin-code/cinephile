import { useMemo, useState } from 'react';
import {
  Check,
  CheckSquare,
  Download,
  HardDrive,
  ListPlus,
  Search,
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
import { FORMAT_OPTIONS, getListConfig, STATUS_OPTIONS } from '../lib/constants';
import {
  computeEntryMinutes,
  formatHours,
  parseDownloaded,
  parseReleaseYear,
  parseTags,
} from '../lib/parsers';
import { PosterCard } from './PosterCard';
import { EmptyState } from './EmptyState';

interface LibraryViewProps {
  mode: 'all' | 'offline';
  items: CatalogItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  onSelectItem: (item: CatalogItem) => void;
  onQuickStatus: (item: CatalogItem, status: WatchStatus) => void;
  onQuickDownload: (item: CatalogItem) => void;
  onIncrementEpisode?: (item: CatalogItem) => void;
  onBatchDownload: (ids: string[], downloadedValue: string) => void;
  onBatchQueue: (ids: string[]) => void;
  onBatchWatched: (ids: string[]) => void;
  onBatchMove: (ids: string[], targetList: FranchiseId) => void;
  onClearWatchedDownloads: () => void;
}

export function LibraryView({
  mode,
  items,
  listNames,
  customLists,
  onSelectItem,
  onQuickStatus,
  onQuickDownload,
  onIncrementEpisode,
  onBatchDownload,
  onBatchQueue,
  onBatchWatched,
  onBatchMove,
  onClearWatchedDownloads,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [listFilter, setListFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_OPTIONS)[number]>('All');
  const [formatFilter, setFormatFilter] = useState<(typeof FORMAT_OPTIONS)[number]>('All');
  const [downloadFilter, setDownloadFilter] = useState<'all' | 'yes' | 'partial' | 'no'>(
    mode === 'offline' ? 'yes' : 'all'
  );
  const [tagFilter, setTagFilter] = useState('All');
  const [minRating, setMinRating] = useState<number>(0);
  const [runtimeFilter, setRuntimeFilter] = useState<'all' | 'under2h' | 'over2h'>('all');

  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [batchMoveTarget, setBatchMoveTarget] = useState<string>(listNames[0] || '');

  const allTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => parseTags(item.tags).forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const offlineStats = useMemo(() => {
    let movies = 0;
    let fullSeries = 0;
    let partialSeries = 0;
    let watchedDownloaded = 0;
    let totalEps = 0;

    items.forEach((item) => {
      const info = parseDownloaded(item.downloaded, item.format, item.details);
      if (info.state === 'none') return;
      if (item.status === 'Watched') watchedDownloaded++;
      if (item.format === 'Series') {
        totalEps += info.totalDownloaded;
        if (info.state === 'all') fullSeries++;
        else partialSeries++;
      } else {
        movies++;
      }
    });

    return {
      totalTitles: movies + fullSeries + partialSeries,
      movies,
      fullSeries,
      partialSeries,
      totalEps,
      watchedDownloaded,
    };
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (mode === 'offline') {
        const d = parseDownloaded(item.downloaded, item.format, item.details);
        if (d.state === 'none') return false;
      } else if (downloadFilter !== 'all') {
        const d = parseDownloaded(item.downloaded, item.format, item.details);
        if (downloadFilter === 'yes' && d.state === 'none') return false;
        if (downloadFilter === 'partial' && d.state !== 'partial') return false;
        if (downloadFilter === 'no' && d.state !== 'none') return false;
      }

      if (listFilter !== 'All' && item.tab !== listFilter) return false;
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (formatFilter !== 'All' && item.format !== formatFilter) return false;
      if (tagFilter !== 'All') {
        const itemTags = parseTags(item.tags).map((t) => t.toLowerCase());
        if (!itemTags.includes(tagFilter.toLowerCase())) return false;
      }
      if (minRating > 0 && item.rating < minRating) return false;

      if (runtimeFilter !== 'all') {
        const mins = computeEntryMinutes(item);
        if (runtimeFilter === 'under2h' && (mins === null || mins > 120)) return false;
        if (runtimeFilter === 'over2h' && (mins === null || mins <= 120)) return false;
      }

      if (q) {
        const haystack = [
          item.title,
          item.tab,
          item.era,
          item.notes,
          item.tags || '',
          parseReleaseYear(item.releaseDate).displayYear,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    items,
    mode,
    query,
    listFilter,
    statusFilter,
    formatFilter,
    downloadFilter,
    tagFilter,
    minRating,
    runtimeFilter,
  ]);

  const totalFilteredMinutes = useMemo(
    () => filtered.reduce((acc, i) => acc + (computeEntryMinutes(i) || 0), 0),
    [filtered]
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const exitSelect = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const selectedArray = Array.from(selectedIds);

  return (
    <div className="mx-auto max-w-[1440px] px-5 pt-10 sm:px-8 sm:pt-14 lg:px-12">
      {/* Header */}
      <div className="flex flex-col gap-6 border-b border-[var(--border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
            {mode === 'offline' ? 'Offline Storage' : 'Cross-Collection Index'}
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.5rem,5vw,3.75rem)] font-medium leading-[1.0] tracking-[-0.02em] text-[var(--text)]">
            {mode === 'offline' ? 'Ready Offline' : 'All Titles'}
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-muted)]">
            {mode === 'offline'
              ? 'Every downloaded movie and partial or complete series across all collections, ready to watch without a connection.'
              : 'Search and filter every film, series, tag, and rating across all languages and collections at once.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {mode === 'offline' && offlineStats.watchedDownloaded > 0 && (
            <button
              type="button"
              onClick={onClearWatchedDownloads}
              className="inline-flex h-10 items-center gap-2 rounded-md border border-[var(--signal-download)]/60 bg-[var(--surface)] px-4 text-xs font-medium text-[var(--signal-download)] transition-colors hover:bg-[var(--signal-download)]/15 whitespace-nowrap"
            >
              <HardDrive className="h-3.5 w-3.5" />
              Clear {offlineStats.watchedDownloaded} Watched
            </button>
          )}

          <button
            type="button"
            onClick={() => (selectMode ? exitSelect() : setSelectMode(true))}
            className={`inline-flex h-10 items-center gap-2 rounded-md border px-4 text-xs font-medium transition-colors whitespace-nowrap ${
              selectMode
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--border-strong)]'
            }`}
          >
            {selectMode ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
            {selectMode ? 'Done Selecting' : 'Select'}
          </button>
        </div>
      </div>

      {/* Offline summary KPI strip */}
      {mode === 'offline' && (
        <div className="mt-6 grid grid-cols-2 divide-x divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-4 lg:divide-y-0">
          <div className="p-5">
            <div className="font-display text-4xl font-medium leading-none text-[var(--text)] tabular-nums">
              {offlineStats.totalTitles}
            </div>
            <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--signal-download)]">
              Titles Ready
            </div>
          </div>
          <div className="p-5">
            <div className="font-display text-4xl font-medium leading-none text-[var(--text)] tabular-nums">
              {offlineStats.movies}
            </div>
            <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-subtle)]">
              Movies / Specials
            </div>
          </div>
          <div className="p-5">
            <div className="font-display text-4xl font-medium leading-none text-[var(--text)] tabular-nums">
              {offlineStats.fullSeries + offlineStats.partialSeries}
            </div>
            <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-subtle)]">
              Series ({offlineStats.partialSeries} partial)
            </div>
          </div>
          <div className="p-5">
            <div className="font-display text-4xl font-medium leading-none text-[var(--text)] tabular-nums">
              {offlineStats.totalEps}
            </div>
            <div className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-subtle)]">
              Series Eps Saved
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="relative min-w-[180px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search across all collections, eras, tags…"
            className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pr-8 pl-9 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <select
          aria-label="Filter by collection"
          value={listFilter}
          onChange={(e) => setListFilter(e.target.value)}
          className="h-9 max-w-[160px] truncate rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="All">All Lists</option>
          {listNames.map((id) => (
            <option key={id} value={id}>
              {getListConfig(id, customLists).shortLabel}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as (typeof STATUS_OPTIONS)[number])}
          className="h-9 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === 'All' ? 'All Status' : s}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by format"
          value={formatFilter}
          onChange={(e) => setFormatFilter(e.target.value as (typeof FORMAT_OPTIONS)[number])}
          className="h-9 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          {FORMAT_OPTIONS.map((f) => (
            <option key={f} value={f}>
              {f === 'All' ? 'All Formats' : f}
            </option>
          ))}
        </select>

        {mode === 'all' && (
          <select
            aria-label="Filter by download state"
            value={downloadFilter}
            onChange={(e) => setDownloadFilter(e.target.value as 'all' | 'yes' | 'partial' | 'no')}
            className="h-9 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="all">Any Download</option>
            <option value="yes">Downloaded</option>
            <option value="partial">Partial Series</option>
            <option value="no">Not Downloaded</option>
          </select>
        )}

        <select
          aria-label="Filter by rating"
          value={minRating}
          onChange={(e) => setMinRating(Number(e.target.value))}
          className="h-9 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value={0}>Any Rating</option>
          <option value={5}>5 Stars</option>
          <option value={4.5}>4.5+ Stars</option>
          <option value={4}>4+ Stars</option>
          <option value={3}>3+ Stars</option>
        </select>

        <select
          aria-label="Filter by runtime"
          value={runtimeFilter}
          onChange={(e) => setRuntimeFilter(e.target.value as 'all' | 'under2h' | 'over2h')}
          className="h-9 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          <option value="all">Any Runtime</option>
          <option value="under2h">Under 2h</option>
          <option value="over2h">Over 2h</option>
        </select>

        {allTags.length > 0 && (
          <select
            aria-label="Filter by tag"
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            className="h-9 max-w-[150px] truncate rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="All">All Tags</option>
            {allTags.map((t) => (
              <option key={t} value={t}>
                #{t}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Results count */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
        <span>
          {filtered.length} {filtered.length === 1 ? 'title' : 'titles'} · {formatHours(totalFilteredMinutes)}
        </span>
        {selectMode && filtered.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedIds(new Set(filtered.map((i) => i.id)))}
            className="text-[var(--accent)] hover:underline"
          >
            Select all {filtered.length}
          </button>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={mode === 'offline' ? 'No offline copies yet' : 'No matching titles'}
            description={
              mode === 'offline'
                ? 'Mark a movie, season, or episode as downloaded to see it ready here.'
                : 'Try broadening your filters or search query.'
            }
          />
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {filtered.map((item) => {
            const checked = selectedIds.has(item.id);
            return (
              <div key={item.id} className="relative">
                {selectMode && (
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.id)}
                    aria-label={checked ? `Deselect ${item.title}` : `Select ${item.title}`}
                    className={`absolute top-2 left-2 z-20 flex h-7 w-7 items-center justify-center rounded-sm border transition-colors ${
                      checked
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)]'
                        : 'border-white/40 bg-[#0E1117]/80 text-[#EEE9DF]'
                    }`}
                  >
                    {checked ? <Check className="h-4 w-4 stroke-[2.5]" /> : null}
                  </button>
                )}
                <div className={selectMode && checked ? 'rounded-md ring-2 ring-[var(--accent)]' : ''}>
                  <PosterCard
                    item={item}
                    customLists={customLists}
                    onSelect={(target) =>
                      selectMode ? toggleSelect(target.id) : onSelectItem(target)
                    }
                    onQuickStatus={onQuickStatus}
                    onQuickDownload={onQuickDownload}
                    onIncrementEpisode={onIncrementEpisode}
                    showFranchiseLabel
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Batch Action Bar */}
      {selectMode && selectedArray.length > 0 && (
        <div className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-strong)] bg-[var(--surface)]/95 p-3 shadow-2xl shadow-black/50 backdrop-blur-md lg:bottom-6">
          <div className="font-mono text-xs font-medium text-[var(--text)] tabular-nums">
            {selectedArray.length} selected
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                onBatchQueue(selectedArray);
                exitSelect();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
            >
              <ListPlus className="h-3.5 w-3.5" />
              Queue
            </button>
            <button
              type="button"
              onClick={() => {
                onBatchDownload(selectedArray, 'All');
                exitSelect();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--signal-download)]/60 bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--signal-download)] hover:bg-[var(--signal-download)]/15"
            >
              <Download className="h-3.5 w-3.5" />
              Downloaded
            </button>
            <button
              type="button"
              onClick={() => {
                onBatchDownload(selectedArray, '');
                exitSelect();
              }}
              className="inline-flex h-8 items-center rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
            >
              Clear DL
            </button>
            <button
              type="button"
              onClick={() => {
                onBatchWatched(selectedArray);
                exitSelect();
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--signal-watched)]/60 bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--signal-watched)] hover:bg-[var(--signal-watched)]/15"
            >
              <Star className="h-3.5 w-3.5" />
              Watched
            </button>

            <div className="flex items-center gap-1">
              <select
                aria-label="Move selected titles to list"
                value={batchMoveTarget}
                onChange={(e) => setBatchMoveTarget(e.target.value)}
                className="h-8 max-w-[120px] truncate rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 text-xs text-[var(--text)]"
              >
                {listNames.map((id) => (
                  <option key={id} value={id}>
                    {getListConfig(id, customLists).shortLabel}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!batchMoveTarget}
                onClick={() => {
                  onBatchMove(selectedArray, batchMoveTarget);
                  exitSelect();
                }}
                className="h-8 rounded-md bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)] disabled:opacity-40"
              >
                Move
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
