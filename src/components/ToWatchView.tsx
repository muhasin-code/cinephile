import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpToLine,
  Check,
  Download,
  Lock,
  Pause,
  Play,
  Shuffle,
  Undo2,
  X,
} from 'lucide-react';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  WatchStatus,
} from '../types/cinephile';
import { getListConfig } from '../lib/constants';
import {
  computeEntryMinutes,
  formatHours,
  getEarlierUnwatched,
  getProgressRatio,
  isItemDownloaded,
  parseDetails,
  parseReleaseYear,
  sortByQueueOrder,
} from '../lib/parsers';
import { useTmdbMeta } from '../hooks/useTmdbMeta';
import { PosterArt } from './PosterArt';
import { EmptyState } from './EmptyState';

interface ToWatchViewProps {
  items: CatalogItem[];
  customLists: Record<string, CustomListMeta>;
  onSelectItem: (item: CatalogItem) => void;
  onStatusChange: (item: CatalogItem, nextStatus: WatchStatus) => void;
  onQuickDownload: (item: CatalogItem) => void;
  onReorderQueue: (status: 'To-Watch' | 'Watching', orderedIds: string[]) => void;
  onInspectWarning: (item: CatalogItem, targetStatus: WatchStatus) => void;
  onOpenFranchise: (franchise: FranchiseId) => void;
  firstListName: string;
}

function QueueRow({
  item,
  index,
  totalCount,
  isHero,
  isNextHero,
  earlierSkippedCount,
  customLists,
  mode,
  canReorder,
  onSelect,
  onMove,
  onPinTop,
  onPrimaryAction,
  onQuickDownload,
  onRemove,
  onInspectWarning,
}: {
  item: CatalogItem;
  index: number;
  totalCount: number;
  isHero?: boolean;
  isNextHero?: boolean;
  earlierSkippedCount: number;
  customLists: Record<string, CustomListMeta>;
  mode: 'Watching' | 'To-Watch';
  canReorder: boolean;
  onSelect: (item: CatalogItem) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onPinTop: (index: number) => void;
  onPrimaryAction: (item: CatalogItem) => void;
  onQuickDownload: (item: CatalogItem) => void;
  onRemove: (item: CatalogItem) => void;
  onInspectWarning: (item: CatalogItem, targetStatus: WatchStatus) => void;
}) {
  const tmdb = useTmdbMeta(item);
  const config = getListConfig(item.tab, customLists);
  const { displayYear } = parseReleaseYear(item.releaseDate);
  const parsedDetails = parseDetails(item.details, item.format);
  const ratio = getProgressRatio(item);
  const isDownloaded = isItemDownloaded(item);

  return (
    <motion.div
      layout
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      role="button"
      tabIndex={0}
      className={`group flex flex-col gap-4 border-b border-[var(--border)] px-4 py-4 transition-colors last:border-b-0 hover:bg-[var(--surface-elevated)]/65 sm:flex-row sm:items-center ${
        isHero || isNextHero ? 'bg-[var(--accent-soft)]' : ''
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {/* Soft serif schedule numeral */}
        <div className="w-9 shrink-0 font-display text-2xl font-medium italic leading-none tabular-nums">
          <span className={isHero || isNextHero ? 'text-[var(--accent)]' : 'text-[var(--text-subtle)]'}>
            {String(index + 1).padStart(2, '0')}
          </span>
        </div>

        {/* Rounded 2:3 thumbnail */}
        <div className="h-20 w-[54px] shrink-0 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface-elevated)]">
          <PosterArt
            title={item.title}
            franchise={item.tab}
            customLists={customLists}
            posterUrl={tmdb?.posterUrl}
            releaseDate={item.releaseDate}
            details={item.details}
            format={item.format}
            className="!p-1.5"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] text-[var(--text-subtle)]">
            <span className="tabular-nums">
              {config.shortLabel} · #{item.slNo}
            </span>
            {isHero && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[var(--accent)]">Featured Now</span>
              </>
            )}
            {isNextHero && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-[var(--accent)]">Next Feature</span>
              </>
            )}
            {earlierSkippedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectWarning(item, 'Watching');
                  }}
                  title={`${earlierSkippedCount} earlier unwatched in ${config.shortLabel} — click to review`}
                  className="inline-flex items-center gap-1 text-[var(--signal-warn)] hover:underline"
                >
                  <AlertTriangle className="h-3 w-3" />
                  {earlierSkippedCount} skipped
                </button>
              </>
            )}
          </div>

          <h3 className="mt-1 truncate font-display text-xl font-medium leading-tight text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
            {item.title}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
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
            {mode === 'To-Watch' && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isDownloaded ? 'text-[var(--signal-download)]' : 'text-[var(--signal-warn)]'
                  }
                >
                  {isDownloaded ? 'Downloaded' : 'Not downloaded'}
                </span>
              </>
            )}
          </div>

          {mode === 'Watching' && item.format === 'Series' && (
            <div className="mt-2.5 h-[2px] max-w-[200px] overflow-hidden rounded-full bg-[var(--border-strong)]">
              <div
                className="h-full bg-[var(--accent)]"
                style={{ width: `${Math.max(ratio * 100, 6)}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {/* Reorder & screening controls */}
      <div
        className="flex flex-wrap items-center justify-end gap-2 sm:shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {canReorder && totalCount > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onPinTop(index)}
              aria-label="Move to #1"
              title="Move to #1"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
            >
              <ArrowUpToLine className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={index === 0}
              onClick={() => onMove(index, -1)}
              aria-label="Move up"
              title="Move up"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={index === totalCount - 1}
              onClick={() => onMove(index, 1)}
              aria-label="Move down"
              title="Move down"
              className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {mode === 'To-Watch' && !isDownloaded && (
          <button
            type="button"
            onClick={() => onQuickDownload(item)}
            title="Mark downloaded to unlock Watching"
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--signal-download)]/60 bg-[var(--bg)] px-2.5 text-xs font-medium text-[var(--signal-download)] transition-colors hover:bg-[var(--signal-download)] hover:text-[#0E1117] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        )}

        <button
          type="button"
          onClick={() => onPrimaryAction(item)}
          title={
            mode === 'To-Watch' && !isDownloaded
              ? 'Download required before watching'
              : undefined
          }
          className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap ${
            mode === 'To-Watch'
              ? isDownloaded
                ? 'bg-[var(--accent)] text-[var(--accent-contrast)]'
                : 'border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--text-muted)]'
              : 'bg-[var(--signal-watched)] text-[#0E1117]'
          }`}
        >
          {mode === 'To-Watch' ? (
            isDownloaded ? (
              <>
                <Play className="h-3 w-3 fill-current" />
                Watch
              </>
            ) : (
              <>
                <Lock className="h-3 w-3" />
                Watch
              </>
            )
          ) : (
            <>
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              Watched
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => onRemove(item)}
          aria-label={mode === 'Watching' ? 'Pause and move back to To-Watch' : 'Move back to Unwatched'}
          title={mode === 'Watching' ? 'Pause (move back to To-Watch)' : 'Move back to Unwatched'}
          className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] transition-colors hover:border-[var(--signal-warn)] hover:text-[var(--signal-warn)]"
        >
          {mode === 'Watching' ? (
            <Pause className="h-3.5 w-3.5" />
          ) : (
            <Undo2 className="h-3.5 w-3.5" />
          )}
        </button>
      </div>
    </motion.div>
  );
}

export function ToWatchView({
  items,
  customLists,
  onSelectItem,
  onStatusChange,
  onQuickDownload,
  onReorderQueue,
  onInspectWarning,
  onOpenFranchise,
  firstListName,
}: ToWatchViewProps) {
  const [listFilter, setListFilter] = useState<string>('All');
  const [paceFilter, setPaceFilter] = useState<'all' | 'under2h' | 'series' | 'downloaded'>('all');
  const [pickedId, setPickedId] = useState<string | null>(null);

  const watchingItems = useMemo(
    () => sortByQueueOrder(items.filter((i) => i.status === 'Watching')),
    [items]
  );

  const allToWatchItems = useMemo(
    () => sortByQueueOrder(items.filter((i) => i.status === 'To-Watch')),
    [items]
  );

  const queueLists = useMemo(
    () => Array.from(new Set(allToWatchItems.map((i) => i.tab))),
    [allToWatchItems]
  );

  const visibleToWatch = useMemo(() => {
    return allToWatchItems.filter((item) => {
      if (listFilter !== 'All' && item.tab !== listFilter) return false;
      if (paceFilter === 'under2h') {
        if (item.format === 'Series') return false;
        const mins = computeEntryMinutes(item);
        return mins !== null && mins <= 120;
      }
      if (paceFilter === 'series') {
        return item.format === 'Series';
      }
      if (paceFilter === 'downloaded') {
        return isItemDownloaded(item);
      }
      return true;
    });
  }, [allToWatchItems, listFilter, paceFilter]);

  const pickedItem = useMemo(
    () => (pickedId ? visibleToWatch.find((i) => i.id === pickedId) || null : null),
    [pickedId, visibleToWatch]
  );

  const handlePickForMe = () => {
    if (visibleToWatch.length === 0) return;
    const pool =
      visibleToWatch.length > 1
        ? visibleToWatch.filter((i) => i.id !== pickedId)
        : visibleToWatch;
    const choice = pool[Math.floor(Math.random() * pool.length)];
    setPickedId(choice.id);
  };

  const totalQueueMinutes = useMemo(
    () => allToWatchItems.reduce((sum, item) => sum + (computeEntryMinutes(item) || 0), 0),
    [allToWatchItems]
  );

  const canReorderVisible = listFilter === 'All' && paceFilter === 'all';

  const reorder = (
    status: 'To-Watch' | 'Watching',
    source: CatalogItem[],
    index: number,
    delta: -1 | 1
  ) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= source.length) return;
    const ids = source.map((i) => i.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(nextIdx, 0, moved);
    onReorderQueue(status, ids);
  };

  const pinTop = (status: 'To-Watch' | 'Watching', source: CatalogItem[], index: number) => {
    if (index <= 0) return;
    const ids = source.map((i) => i.id);
    const [moved] = ids.splice(index, 1);
    ids.unshift(moved);
    onReorderQueue(status, ids);
  };

  const heroIsWatching = watchingItems.length > 0;

  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-10 sm:px-8 sm:pt-14 lg:px-12">
      {/* Header */}
      <div className="flex flex-col gap-6 border-b border-[var(--border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
            Up Next Lineup
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.5rem,5vw,3.75rem)] font-medium leading-[1.0] tracking-[-0.02em] text-[var(--text)]">
            To-Watch Queue
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--text-muted)]">
            Rank films and series across collections to set local precedence. Titles must enter
            this queue before moving into <span className="font-medium text-[var(--text)]">Watching</span>; the first active screening headlines your home screen.
          </p>
        </div>

        <div className="flex items-stretch divide-x divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] font-mono tabular-nums shrink-0">
          <div className="px-5 py-3">
            <div className="font-display text-3xl font-medium leading-none text-[var(--text)]">
              {String(allToWatchItems.length).padStart(2, '0')}
            </div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[var(--text-subtle)]">
              Queued
            </div>
          </div>
          <div className="px-5 py-3">
            <div className="font-display text-3xl font-medium leading-none text-[var(--text)]">
              {formatHours(totalQueueMinutes)}
            </div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.1em] text-[var(--text-subtle)]">
              Runtime
            </div>
          </div>
        </div>
      </div>

      {/* Currently Watching */}
      {watchingItems.length > 0 && (
        <section className="mt-12">
          <div className="mb-3 flex items-end justify-between">
            <div>
              <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                Currently Watching
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Takes home-screen precedence over the queue · 01 appears first
              </p>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {watchingItems.map((item, idx) => (
              <QueueRow
                key={item.id}
                item={item}
                index={idx}
                totalCount={watchingItems.length}
                isHero={idx === 0}
                earlierSkippedCount={getEarlierUnwatched(item, items).length}
                customLists={customLists}
                mode="Watching"
                canReorder
                onSelect={onSelectItem}
                onMove={(i, d) => reorder('Watching', watchingItems, i, d)}
                onPinTop={(i) => pinTop('Watching', watchingItems, i)}
                onPrimaryAction={(target) => onStatusChange(target, 'Watched')}
                onQuickDownload={onQuickDownload}
                onRemove={(target) => onStatusChange(target, 'To-Watch')}
                onInspectWarning={onInspectWarning}
              />
            ))}
          </div>
        </section>
      )}

      {/* Up Next */}
      <section className="mt-12">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-medium text-[var(--text)]">
              Up Next
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {heroIsWatching
                ? 'Adjust precedence to decide what starts after your current screening.'
                : 'Nothing currently watching — entry 01 takes the home spotlight.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 text-xs font-medium">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'under2h', label: 'Under 2h' },
                  { id: 'series', label: 'Series' },
                  { id: 'downloaded', label: 'Downloaded' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPaceFilter(opt.id);
                    setPickedId(null);
                  }}
                  className={`rounded-sm px-2.5 py-1 transition-colors whitespace-nowrap ${
                    paceFilter === opt.id
                      ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {visibleToWatch.length > 0 && (
              <button
                type="button"
                onClick={handlePickForMe}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] transition-opacity hover:opacity-85 whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Pick for Me
              </button>
            )}
          </div>
        </div>

        {queueLists.length > 1 && (
          <div className="mb-3 flex flex-wrap items-center gap-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setListFilter('All')}
              className={`rounded-md border px-2.5 py-1 transition-colors ${
                listFilter === 'All'
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              All Lists ({allToWatchItems.length})
            </button>
            {queueLists.map((name) => {
              const cfg = getListConfig(name, customLists);
              const count = allToWatchItems.filter((i) => i.tab === name).length;
              const active = listFilter === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => setListFilter(name)}
                  className={`rounded-md border px-2.5 py-1 transition-colors ${
                    active
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                      : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  {cfg.shortLabel} ({count})
                </button>
              );
            })}
          </div>
        )}

        {pickedItem && (
          <div className="mb-4 flex flex-col gap-3 rounded-lg border border-[var(--accent)]/55 bg-[var(--accent-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--accent)]">
                Tonight&apos;s Pick
              </p>
              <h3 className="mt-0.5 truncate font-display text-2xl font-medium text-[var(--text)]">
                {pickedItem.title}
              </h3>
              <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                {getListConfig(pickedItem.tab, customLists).shortLabel} ·{' '}
                {parseReleaseYear(pickedItem.releaseDate).displayYear}
                {pickedItem.duration && pickedItem.duration !== 'TBD'
                  ? ` · ${pickedItem.duration}`
                  : ''}
                {isItemDownloaded(pickedItem) ? ' · Downloaded' : ' · Needs download'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSelectItem(pickedItem)}
                className="h-8 rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
              >
                Open
              </button>
              {isItemDownloaded(pickedItem) ? (
                <button
                  type="button"
                  onClick={() => onStatusChange(pickedItem, 'Watching')}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)]"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Watch
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onQuickDownload(pickedItem)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              )}
              <button
                type="button"
                onClick={handlePickForMe}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]"
                aria-label="Pick another"
                title="Pick another"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPickedId(null)}
                className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-subtle)] hover:text-[var(--text)]"
                aria-label="Dismiss pick"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {visibleToWatch.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title={
                allToWatchItems.length === 0 ? 'Your queue is clear' : 'No queued titles match'
              }
              description={
                allToWatchItems.length === 0
                  ? 'Open any film or series from your collections and move it from Unwatched into To-Watch before starting it.'
                  : 'Try switching the runtime or collection filter to see the rest of your queue.'
              }
              action={
                allToWatchItems.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onOpenFranchise(firstListName)}
                    className="rounded-md bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-contrast)]"
                  >
                    Browse {getListConfig(firstListName, customLists).shortLabel}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setListFilter('All');
                      setPaceFilter('all');
                    }}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] hover:border-[var(--border-strong)]"
                  >
                    Reset filters
                  </button>
                )
              }
            />
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            {visibleToWatch.map((item, idx) => (
              <QueueRow
                key={item.id}
                item={item}
                index={idx}
                totalCount={visibleToWatch.length}
                isNextHero={!heroIsWatching && canReorderVisible && idx === 0}
                earlierSkippedCount={getEarlierUnwatched(item, items).length}
                customLists={customLists}
                mode="To-Watch"
                canReorder={canReorderVisible}
                onSelect={onSelectItem}
                onMove={(i, d) => reorder('To-Watch', allToWatchItems, i, d)}
                onPinTop={(i) => pinTop('To-Watch', allToWatchItems, i)}
                onPrimaryAction={(target) => onStatusChange(target, 'Watching')}
                onQuickDownload={onQuickDownload}
                onRemove={(target) => onStatusChange(target, 'Unwatched')}
                onInspectWarning={onInspectWarning}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
