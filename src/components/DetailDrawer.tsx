import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  ListPlus,
  Lock,
  Pencil,
  Play,
  Plus,
  Repeat2,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  SeasonLogEntry,
  TitleFormat,
  WatchStatus,
} from '../types/cinephile';
import { getListConfig, TAG_PRESETS } from '../lib/constants';
import {
  useTmdbMeta,
  useTmdbNextEpisode,
  useTmdbRichInfo,
} from '../hooks/useTmdbMeta';
import { findAndFetchTmdbDetails, hasTmdbKey } from '../lib/tmdb';
import {
  formatRating,
  formatShortDate,
  formatWatchSpan,
  getEarlierUnwatched,
  getSeasonBreakdown,
  isItemDownloaded,
  parseDetails,
  parseDownloaded,
  parseReleaseYear,
  parseRewatches,
  parseSeasonLogs,
  parseTags,
  serializeDownloaded,
  serializeRewatches,
  serializeSeasonLogs,
  serializeTags,
  todayIso,
} from '../lib/parsers';
import { PosterArt } from './PosterArt';

function HalfStarRating({
  value,
  onChange,
}: {
  value: number;
  onChange: (next: number) => void;
}) {
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {[1, 2, 3, 4, 5].map((star) => {
        const halfVal = star - 0.5;
        const fullVal = star;
        const isFull = value >= fullVal;
        const isHalf = !isFull && value >= halfVal;

        return (
          <div
            key={star}
            className={`relative flex h-9 w-9 items-center justify-center rounded-md border transition-colors ${
              isFull || isHalf
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-subtle)] hover:border-[var(--border-strong)]'
            }`}
          >
            <div className="pointer-events-none relative h-4 w-4">
              <Star className="h-4 w-4" />
              {(isHalf || isFull) && (
                <div
                  className={`absolute inset-y-0 left-0 overflow-hidden ${
                    isFull ? 'w-full' : 'w-1/2'
                  }`}
                >
                  <Star className="h-4 w-4 fill-current text-[var(--accent)]" />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onChange(value === halfVal ? 0 : halfVal)}
              aria-label={`Rate ${halfVal} out of 5`}
              title={`${halfVal} ★`}
              className="absolute inset-y-0 left-0 w-1/2 rounded-l-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
            />
            <button
              type="button"
              onClick={() => onChange(value === fullVal ? 0 : fullVal)}
              aria-label={`Rate ${fullVal} out of 5`}
              title={`${fullVal} ★`}
              className="absolute inset-y-0 right-0 w-1/2 rounded-r-md focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--accent)]"
            />
          </div>
        );
      })}
      {value > 0 && (
        <span className="ml-2 font-mono text-xs text-[var(--text-muted)] tabular-nums">
          {formatRating(value)} / 5
        </span>
      )}
    </div>
  );
}

interface DetailDrawerProps {
  item: CatalogItem | null;
  allItems: CatalogItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  onClose: () => void;
  onStatusChange: (
    item: CatalogItem,
    status: WatchStatus,
    dateWatched?: string,
    progress?: number,
    dateStarted?: string
  ) => void;
  onDownloadAndWatch?: (item: CatalogItem) => void;
  onFieldChange: (
    item: CatalogItem,
    field:
      | 'notes'
      | 'rating'
      | 'dateStarted'
      | 'dateWatched'
      | 'progress'
      | 'downloaded'
      | 'tags'
      | 'rewatches'
      | 'seasonLogs',
    value: string | number
  ) => void;
  onMoveItem: (item: CatalogItem, targetList: FranchiseId, insertAtIndex: number) => void;
  onUpdateMeta: (
    item: CatalogItem,
    patch: Pick<CatalogItem, 'title' | 'format' | 'details' | 'releaseDate' | 'duration' | 'era'>
  ) => void;
  onDeleteItem: (item: CatalogItem) => void;
  onJumpToItem?: (item: CatalogItem) => void;
  onOpenCreateList: () => void;
  shortcutsDisabled?: boolean;
}

const STATUS_TABS: WatchStatus[] = ['Unwatched', 'To-Watch', 'Watching', 'Watched'];

export function DetailDrawer({
  item,
  allItems,
  listNames,
  customLists,
  onClose,
  onStatusChange,
  onDownloadAndWatch,
  onFieldChange,
  onMoveItem,
  onUpdateMeta,
  onDeleteItem,
  onJumpToItem,
  onOpenCreateList,
  shortcutsDisabled = false,
}: DetailDrawerProps) {
  const tmdb = useTmdbMeta(item);
  const richInfo = useTmdbRichInfo(tmdb);
  const [notesDraft, setNotesDraft] = useState('');
  const [startDateDraft, setStartDateDraft] = useState('');
  const [dateDraft, setDateDraft] = useState('');
  const [progressDraft, setProgressDraft] = useState(0);
  const [moveTarget, setMoveTarget] = useState<string>('');
  const [movePosition, setMovePosition] = useState<string>('end');
  const [showQueueHint, setShowQueueHint] = useState(false);

  const [isEditingMeta, setIsEditingMeta] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editFormat, setEditFormat] = useState<TitleFormat>('Movie');
  const [editReleaseDate, setEditReleaseDate] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editEra, setEditEra] = useState('');
  const [editSeasonsCount, setEditSeasonsCount] = useState(1);
  const [editEpisodesPerSeason, setEditEpisodesPerSeason] = useState<number[]>([8]);
  const [autoFillingMeta, setAutoFillingMeta] = useState(false);
  const [autoFillMessage, setAutoFillMessage] = useState('');
  const [customTagDraft, setCustomTagDraft] = useState('');
  const [rewatchDateDraft, setRewatchDateDraft] = useState(todayIso());
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const tmdbEnabled = hasTmdbKey();

  useEffect(() => {
    if (!item) return;
    setNotesDraft(item.notes || '');
    setStartDateDraft(item.dateStarted || '');
    setDateDraft(item.dateWatched || '');
    setProgressDraft(item.progress || 0);
    setShowQueueHint(false);
    setIsEditingMeta(false);
    setAutoFillingMeta(false);
    setAutoFillMessage('');
    setCustomTagDraft('');
    setRewatchDateDraft(todayIso());
    setConfirmDeleteOpen(false);
    const otherFirst = listNames.find((name) => name !== item.tab) || '';
    setMoveTarget(otherFirst);
    setMovePosition('end');
  }, [item?.id, item?.notes, item?.dateStarted, item?.dateWatched, item?.progress, item?.tab, listNames]);

  useEffect(() => {
    scrollContainerRef.current?.scrollTo({ top: 0 });
  }, [item?.id]);

  useEffect(() => {
    setMovePosition('end');
  }, [moveTarget]);

  const parsed = item ? parseDetails(item.details, item.format) : null;
  const maxEpisodes = parsed?.episodeCount || 0;
  const nextEpisode = useTmdbNextEpisode(item, tmdb, progressDraft);
  const seasons = item ? getSeasonBreakdown(item.details, item.format) : [];
  const downloadInfo = item
    ? parseDownloaded(item.downloaded, item.format, item.details)
    : null;
  const isDownloaded = item ? isItemDownloaded(item) : false;
  const itemTags = useMemo(() => (item ? parseTags(item.tags) : []), [item?.tags]);
  const itemRewatches = useMemo(() => (item ? parseRewatches(item.rewatches) : []), [item?.rewatches]);
  const seasonLogs = useMemo(() => (item ? parseSeasonLogs(item.seasonLogs) : {}), [item?.seasonLogs]);
  const config = item ? getListConfig(item.tab, customLists) : null;
  const yearLabel = item ? parseReleaseYear(item.releaseDate).displayYear : '';

  const sameCollectionSorted = useMemo(
    () =>
      item
        ? allItems
            .filter((i) => i.tab === item.tab)
            .sort((a, b) => a.watchOrder - b.watchOrder)
        : [],
    [allItems, item?.tab]
  );
  const currentCollectionIndex = item
    ? sameCollectionSorted.findIndex((i) => i.id === item.id)
    : -1;
  const prevItem =
    currentCollectionIndex > 0 ? sameCollectionSorted[currentCollectionIndex - 1] : null;
  const nextItem =
    currentCollectionIndex >= 0 && currentCollectionIndex < sameCollectionSorted.length - 1
      ? sameCollectionSorted[currentCollectionIndex + 1]
      : null;

  const destinationOptions = useMemo(
    () => (item ? listNames.filter((n) => n !== item.tab) : []),
    [item, listNames]
  );

  const destinationItems = useMemo(
    () =>
      moveTarget
        ? allItems
            .filter((i) => i.tab === moveTarget)
            .sort((a, b) => a.watchOrder - b.watchOrder)
        : [],
    [allItems, moveTarget]
  );

  const earlierUnwatched = useMemo(
    () => (item && item.status !== 'Watched' ? getEarlierUnwatched(item, allItems) : []),
    [item, allItems]
  );

  const isQueuedForWatching = item ? item.status === 'To-Watch' || item.status === 'Watching' : false;
  const canEnterWatching = item
    ? item.status === 'Watching' || (item.status === 'To-Watch' && isDownloaded)
    : false;

  const commitProgress = useCallback(
    (nextEp: number) => {
      if (!item) return;
      setProgressDraft(nextEp);
      onFieldChange(item, 'progress', nextEp);
      if (maxEpisodes > 0 && nextEp >= maxEpisodes && item.status !== 'Watched') {
        onStatusChange(
          item,
          'Watched',
          item.dateWatched || todayIso(),
          nextEp,
          item.dateStarted || ''
        );
      } else if (nextEp > 0 && nextEp < maxEpisodes && item.status === 'To-Watch') {
        onStatusChange(
          item,
          'Watching',
          item.dateWatched,
          nextEp,
          item.dateStarted || todayIso()
        );
      } else if (nextEp > 0 && nextEp < maxEpisodes && item.status === 'Unwatched') {
        setShowQueueHint(true);
      }
    },
    [item, maxEpisodes, onFieldChange, onStatusChange]
  );

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsDisabled) return;
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (isEditingMeta || confirmDeleteOpen) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === 'ArrowLeft' && prevItem && onJumpToItem) {
        e.preventDefault();
        onJumpToItem(prevItem);
      } else if (e.key === 'ArrowRight' && nextItem && onJumpToItem) {
        e.preventDefault();
        onJumpToItem(nextItem);
      } else if ((e.key === 'd' || e.key === 'D') && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        onFieldChange(item, 'downloaded', isDownloaded ? '' : 'All');
      } else if (
        (e.key === '+' || e.key === '=') &&
        item.format === 'Series' &&
        maxEpisodes > 0 &&
        !e.metaKey &&
        !e.ctrlKey
      ) {
        e.preventDefault();
        commitProgress(Math.min(maxEpisodes, progressDraft + 1));
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [
    item,
    onClose,
    shortcutsDisabled,
    isEditingMeta,
    confirmDeleteOpen,
    prevItem,
    nextItem,
    onJumpToItem,
    onFieldChange,
    isDownloaded,
    maxEpisodes,
    progressDraft,
    commitProgress,
  ]);

  const handleConfirmMove = () => {
    if (!item || !moveTarget) return;
    const insertIdx =
      movePosition === 'end'
        ? destinationItems.length
        : Math.min(destinationItems.length, Math.max(0, parseInt(movePosition, 10) || 0));
    onMoveItem(item, moveTarget, insertIdx);
  };

  const openEditMeta = () => {
    if (!item) return;
    setEditTitle(item.title);
    setEditFormat(item.format);
    setEditReleaseDate(item.releaseDate === 'TBD' ? '' : item.releaseDate);
    setEditDuration(item.duration === 'TBD' ? '' : item.duration);
    setEditEra(item.era && item.era !== 'General' ? item.era : '');
    const existingSeasons = getSeasonBreakdown(item.details, item.format);
    if (existingSeasons.length > 0) {
      const maxS = Math.max(...existingSeasons.map((s) => s.season));
      const counts = Array.from({ length: maxS }, (_, i) => {
        const found = existingSeasons.find((s) => s.season === i + 1);
        return found ? found.episodes : 0;
      });
      setEditSeasonsCount(counts.length);
      setEditEpisodesPerSeason(counts);
    } else {
      setEditSeasonsCount(1);
      setEditEpisodesPerSeason([8]);
    }
    setIsEditingMeta(true);
  };

  const handleEditSeasonCountChange = (raw: string) => {
    const num = parseInt(raw, 10);
    const nextCount = isNaN(num) ? 1 : Math.min(30, Math.max(1, num));
    setEditSeasonsCount(nextCount);
    setEditEpisodesPerSeason((prev) => {
      if (nextCount <= prev.length) return prev.slice(0, nextCount);
      const fallback = prev[prev.length - 1] || 8;
      return [...prev, ...Array(nextCount - prev.length).fill(fallback)];
    });
  };

  const handleEditEpisodeChange = (idx: number, raw: string) => {
    const num = parseInt(raw, 10);
    const nextVal = isNaN(num) ? 0 : Math.min(200, Math.max(0, num));
    setEditEpisodesPerSeason((prev) => prev.map((v, i) => (i === idx ? nextVal : v)));
  };

  const handleAutoFillFromTmdb = async () => {
    if (!editTitle.trim() || !tmdbEnabled) return;
    setAutoFillingMeta(true);
    setAutoFillMessage('');
    try {
      const full = await findAndFetchTmdbDetails(editTitle, editReleaseDate, editFormat);
      if (!full) {
        setAutoFillMessage('No TMDB match found.');
        return;
      }
      if (full.releaseDate && full.releaseDate !== 'TBD') {
        setEditReleaseDate(full.releaseDate);
      }
      if (full.duration && full.duration !== 'TBD') {
        setEditDuration(full.duration);
      }
      if (editFormat === 'Series' && full.episodesPerSeason.length > 0) {
        setEditSeasonsCount(full.episodesPerSeason.length);
        setEditEpisodesPerSeason(full.episodesPerSeason);
      }
      setAutoFillMessage('Auto-filled from TMDB. Review & save.');
    } finally {
      setAutoFillingMeta(false);
    }
  };

  const toggleItemTag = (tag: string) => {
    if (!item) return;
    const lower = tag.toLowerCase();
    const exists = itemTags.some((t) => t.toLowerCase() === lower);
    const next = exists
      ? itemTags.filter((t) => t.toLowerCase() !== lower)
      : [...itemTags, tag];
    onFieldChange(item, 'tags', serializeTags(next));
  };

  const addCustomItemTag = () => {
    if (!item) return;
    const cleaned = customTagDraft.trim();
    if (!cleaned) return;
    onFieldChange(item, 'tags', serializeTags([...itemTags, cleaned]));
    setCustomTagDraft('');
  };

  const addRewatchDate = (isoDate: string) => {
    if (!item || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return;
    const next = [...itemRewatches, isoDate];
    onFieldChange(item, 'rewatches', serializeRewatches(next));
  };

  const removeRewatchAt = (idx: number) => {
    if (!item) return;
    const next = itemRewatches.filter((_, i) => i !== idx);
    onFieldChange(item, 'rewatches', serializeRewatches(next));
  };

  const updateSeasonLog = (seasonNum: number, patch: Partial<SeasonLogEntry>) => {
    if (!item) return;
    const existing: SeasonLogEntry = seasonLogs[seasonNum] || { status: 'Unwatched' };
    const merged: SeasonLogEntry = { ...existing, ...patch };
    if (merged.status === 'Unwatched') {
      merged.dateStarted = '';
      merged.dateWatched = '';
    }
    const nextLogs = { ...seasonLogs, [seasonNum]: merged };
    onFieldChange(item, 'seasonLogs', serializeSeasonLogs(nextLogs));
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    if (!item || !editTitle.trim()) return;
    let nextDetails = item.details || 'N/A';
    if (editFormat === 'Series') {
      if (editSeasonsCount === 1) {
        const eps = editEpisodesPerSeason[0] || 0;
        nextDetails = eps > 0 ? `S1, Eps 1-${eps}` : 'S1';
      } else {
        const breakdown = editEpisodesPerSeason
          .map((count, i) => `S${i + 1}: ${count}`)
          .join(', ');
        nextDetails = `${editSeasonsCount} Seasons · ${breakdown}`;
      }
    } else if (item.format === 'Series') {
      nextDetails = 'N/A';
    }

    const rawDur = editDuration.trim();
    const nextDuration = rawDur
      ? /^\d+$/.test(rawDur) && editFormat !== 'Series'
        ? `${rawDur} min`
        : /^\d+$/.test(rawDur) && editFormat === 'Series'
          ? `~${rawDur} min/ep`
          : rawDur
      : 'TBD';

    onUpdateMeta(item, {
      title: editTitle.trim(),
      format: editFormat,
      details: nextDetails,
      releaseDate: editReleaseDate.trim() || 'TBD',
      duration: nextDuration,
      era: editEra.trim(),
    });
    setIsEditingMeta(false);
  };

  const sameListEraSuggestions = useMemo(() => {
    if (!item) return [];
    return Array.from(
      new Set(
        allItems
          .filter((i) => i.tab === item.tab)
          .map((i) => i.era?.trim())
          .filter((v): v is string => Boolean(v && v !== 'General'))
      )
    );
  }, [allItems, item]);

  const hasReversedSeriesDates =
    item?.format === 'Series' &&
    Boolean(startDateDraft && dateDraft && dateDraft < startDateDraft);

  return (
    <AnimatePresence>
      {item && config && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={item.title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          {/* Midnight Screening Dossier Modal */}
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.99 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl shadow-black/50"
          >
            {/* Floating Pinned Controls */}
            <div className="pointer-events-none absolute inset-x-4 top-4 z-30 flex items-center justify-between">
              <div>
                {onJumpToItem && (prevItem || nextItem) && (
                  <div className="pointer-events-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={!prevItem}
                      onClick={() => prevItem && onJumpToItem(prevItem)}
                      aria-label={prevItem ? `Previous: ${prevItem.title}` : 'No previous title'}
                      title={prevItem ? `Previous: ${prevItem.title} (←)` : undefined}
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0E1117]/75 backdrop-blur-sm text-[#EEE9DF] transition-colors hover:border-white/50 hover:bg-[#0E1117] disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={!nextItem}
                      onClick={() => nextItem && onJumpToItem(nextItem)}
                      aria-label={nextItem ? `Next: ${nextItem.title}` : 'No next title'}
                      title={nextItem ? `Next: ${nextItem.title} (→)` : undefined}
                      className="flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0E1117]/75 backdrop-blur-sm text-[#EEE9DF] transition-colors hover:border-white/50 hover:bg-[#0E1117] disabled:opacity-30"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dossier"
                className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-md border border-white/20 bg-[#0E1117]/75 backdrop-blur-sm text-[#EEE9DF] transition-colors hover:border-white/50 hover:bg-[#0E1117]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Body (backdrop anchored behind positive-padded header; zero clipping) */}
            <div
              ref={scrollContainerRef}
              className="relative flex-1 overflow-y-auto overflow-x-hidden"
            >
              {/* Header Backdrop */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-44 sm:h-52 overflow-hidden bg-[#0E1117]">
                <img
                  key={`${item.id}-${tmdb?.backdropUrl || config.backdrop}`}
                  src={tmdb?.backdropUrl || config.backdrop}
                  alt={`${item.title} still`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover opacity-75"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[var(--surface)] via-[var(--surface)]/35 to-black/30"
                />
              </div>

              <div className="relative z-10 px-5 pt-28 pb-10 sm:px-8 sm:pt-36">
                <div className="flex gap-5">
                  <div className="relative h-36 w-24 sm:h-44 sm:w-[118px] shrink-0 overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg)] shadow-xl shadow-black/50">
                    <PosterArt
                      key={item.id}
                      title={item.title}
                      franchise={item.tab}
                      customLists={customLists}
                      posterUrl={tmdb?.posterUrl}
                      releaseDate={item.releaseDate}
                      details={item.details}
                      format={item.format}
                    />
                  </div>

                  <div className="min-w-0 flex-1 pt-[72px] sm:pt-[74px]">
                  <p className="font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                    {config.shortLabel} · #{String(item.slNo).padStart(2, '0')}
                    {item.era && item.era !== 'General' ? ` · ${item.era}` : ''}
                  </p>
                  <h2 className="mt-1 font-display text-3xl sm:text-[2.25rem] font-medium leading-[1.02] tracking-[-0.015em] text-[var(--text)]">
                    {item.title}
                  </h2>

                  <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                    <span>{yearLabel}</span>
                    {item.duration && item.duration !== 'TBD' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.duration}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{item.format}</span>
                    {parsed?.displayLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{parsed.displayLabel}</span>
                      </>
                    )}
                    {tmdb?.rating && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--text)]">
                          <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                          {tmdb.rating.toFixed(1)}
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => (isEditingMeta ? setIsEditingMeta(false) : openEditMeta())}
                    className="mt-2.5 inline-flex items-center gap-1.5 rounded-sm text-[11px] font-medium text-[var(--accent)] transition-opacity hover:opacity-80 hover:underline"
                  >
                    <Pencil className="h-3 w-3" />
                    {isEditingMeta ? 'Close editor' : 'Edit details'}
                  </button>
                </div>
              </div>

              {isEditingMeta && (
                <form
                  onSubmit={handleSaveMeta}
                  className="mt-5 space-y-3.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] p-4"
                >
                  {tmdbEnabled && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {autoFillMessage || 'Pull release year, runtime & season counts automatically'}
                      </span>
                      <button
                        type="button"
                        disabled={autoFillingMeta || !editTitle.trim()}
                        onClick={handleAutoFillFromTmdb}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-2.5 text-[11px] font-semibold text-[var(--accent)] transition-opacity hover:opacity-85 disabled:opacity-45"
                      >
                        <Sparkles className={`h-3 w-3 ${autoFillingMeta ? 'animate-pulse' : ''}`} />
                        {autoFillingMeta ? 'Fetching…' : 'Auto-fill from TMDB'}
                      </button>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label htmlFor="edit-title" className="text-[11px] font-medium text-[var(--text)]">
                        Title
                      </label>
                      <input
                        id="edit-title"
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-format" className="text-[11px] font-medium text-[var(--text)]">
                        Format
                      </label>
                      <select
                        id="edit-format"
                        value={editFormat}
                        onChange={(e) => setEditFormat(e.target.value as TitleFormat)}
                        className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                      >
                        <option value="Movie">Movie</option>
                        <option value="Series">Series</option>
                        <option value="Short">Short</option>
                        <option value="Special">Special</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label htmlFor="edit-release" className="text-[11px] font-medium text-[var(--text)]">
                        {editFormat === 'Series' ? 'Year Span' : 'Release Year'}
                      </label>
                      <input
                        id="edit-release"
                        type="text"
                        value={editReleaseDate}
                        onChange={(e) => setEditReleaseDate(e.target.value)}
                        placeholder={editFormat === 'Series' ? '2022–Present' : '2025'}
                        className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-duration" className="text-[11px] font-medium text-[var(--text)]">
                        {editFormat === 'Series' ? 'Avg Min / Ep' : 'Duration'}
                      </label>
                      <input
                        id="edit-duration"
                        type="text"
                        value={editDuration}
                        onChange={(e) => setEditDuration(e.target.value)}
                        placeholder={editFormat === 'Series' ? '~45 min/ep' : '148 min'}
                        className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-era" className="text-[11px] font-medium text-[var(--text)]">
                        Era / Phase
                      </label>
                      <input
                        id="edit-era"
                        type="text"
                        list="detail-era-suggestions"
                        value={editEra}
                        onChange={(e) => setEditEra(e.target.value)}
                        placeholder="Optional"
                        className="mt-1 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                      />
                      <datalist id="detail-era-suggestions">
                        {sameListEraSuggestions.map((s) => (
                          <option key={s} value={s} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  {editFormat === 'Series' && (
                    <div className="space-y-2.5 border-t border-[var(--border)] pt-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label htmlFor="edit-seasons-count" className="text-[11px] font-medium text-[var(--text)]">
                            Seasons
                          </label>
                          <input
                            id="edit-seasons-count"
                            type="number"
                            min={1}
                            max={30}
                            value={editSeasonsCount}
                            onChange={(e) => handleEditSeasonCountChange(e.target.value)}
                            className="h-7 w-16 rounded-sm border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                          />
                        </div>
                        <span className="font-mono text-[11px] text-[var(--accent)] tabular-nums">
                          {editEpisodesPerSeason.reduce((sum, n) => sum + (n || 0), 0)} eps total
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {editEpisodesPerSeason.map((count, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between gap-1.5 rounded-sm border border-[var(--border)] bg-[var(--surface)] px-2 py-1"
                          >
                            <label
                              htmlFor={`edit-season-${idx}`}
                              className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums"
                            >
                              S{idx + 1}
                            </label>
                            <input
                              id={`edit-season-${idx}`}
                              type="number"
                              min={0}
                              max={200}
                              value={count}
                              onChange={(e) => handleEditEpisodeChange(idx, e.target.value)}
                              className="w-11 bg-transparent text-right font-mono text-xs text-[var(--text)] tabular-nums focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setIsEditingMeta(false)}
                      className="h-8 rounded-md border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-8 rounded-md bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                    >
                      Save Details
                    </button>
                  </div>
                </form>
              )}

              {tmdb?.genres && tmdb.genres.length > 0 && (
                <p className="mt-5 font-mono text-[11px] text-[var(--text-subtle)]">
                  {tmdb.genres.join(' · ')}
                </p>
              )}

              {tmdb?.overview && (
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                  {tmdb.overview}
                </p>
              )}

              {richInfo && (richInfo.director || richInfo.cast.length > 0 || richInfo.trailerUrl) && (
                <div className="mt-4 flex flex-col gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)]/70 px-3.5 py-3 text-xs">
                  {richInfo.director && (
                    <p className="text-[var(--text-muted)]">
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                        {item.format === 'Series' ? 'Created by ' : 'Directed by '}
                      </span>
                      <span className="font-medium text-[var(--text)]">{richInfo.director}</span>
                    </p>
                  )}
                  {richInfo.cast.length > 0 && (
                    <p className="text-[var(--text-muted)]">
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                        Cast{' '}
                      </span>
                      <span className="text-[var(--text)]">{richInfo.cast.join(' · ')}</span>
                    </p>
                  )}
                  {richInfo.trailerUrl && (
                    <div className="pt-0.5">
                      <a
                        href={richInfo.trailerUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-[var(--accent)] hover:underline"
                      >
                        <Play className="h-3 w-3 fill-current" />
                        Watch Trailer
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {/* Section 1: Four-state Status */}
              <div className="mt-7 border-t border-[var(--border)] pt-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text)]">
                    Watch Status
                  </span>
                  {item.status === 'To-Watch' && item.queueOrder ? (
                    <span className="font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                      Queue #{String(item.queueOrder).padStart(2, '0')}
                    </span>
                  ) : null}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {STATUS_TABS.map((status) => {
                    const active = item.status === status;
                    const locked = status === 'Watching' && !canEnterWatching;
                    const Icon =
                      status === 'Watched'
                        ? Check
                        : status === 'Watching'
                          ? locked
                            ? Lock
                            : Play
                          : status === 'To-Watch'
                            ? ListPlus
                            : Eye;
                    return (
                      <button
                        key={status}
                        type="button"
                        title={
                          locked
                            ? !isQueuedForWatching && !isDownloaded
                              ? 'Add to To-Watch and mark downloaded before starting'
                              : !isQueuedForWatching
                                ? 'Add to To-Watch before starting to watch'
                                : 'Download this title (or at least one episode) before starting'
                            : undefined
                        }
                        onClick={() => {
                          if (locked) {
                            setShowQueueHint(true);
                            return;
                          }
                          setShowQueueHint(false);
                          onStatusChange(
                            item,
                            status,
                            status === 'Unwatched'
                              ? ''
                              : status === 'Watched' && !item.dateWatched
                                ? todayIso()
                                : item.dateWatched,
                            status === 'Unwatched'
                              ? 0
                              : status === 'Watched' && maxEpisodes > 0
                                ? maxEpisodes
                                : item.progress,
                            status === 'Unwatched'
                              ? ''
                              : item.format === 'Series'
                                ? status === 'Watching' && !item.dateStarted
                                  ? todayIso()
                                  : item.dateStarted || ''
                                : undefined
                          );
                        }}
                        className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                          active
                            ? status === 'Watching'
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                              : status === 'Watched'
                                ? 'border-[var(--signal-watched)] bg-[var(--signal-watched)] text-[#0E1117] font-semibold'
                                : 'border-[var(--ink-btn)] bg-[var(--ink-btn)] text-[var(--ink-btn-text)] font-semibold'
                            : locked
                              ? 'border-[var(--border)] bg-transparent text-[var(--text-subtle)] opacity-60 hover:opacity-85'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {status}
                      </button>
                    );
                  })}
                </div>

                {showQueueHint && !canEnterWatching && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--signal-warn)]/50 bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text)]">
                    <span>
                      {!isQueuedForWatching && !isDownloaded ? (
                        <>
                          Move to <span className="font-semibold">To-Watch</span> and{' '}
                          <span className="font-semibold">download</span> this title before watching.
                        </>
                      ) : !isQueuedForWatching ? (
                        <>
                          Move to <span className="font-semibold">To-Watch</span> before starting to watch.
                        </>
                      ) : (
                        <>
                          <span className="font-semibold">Download</span>{' '}
                          {item.format === 'Series'
                            ? 'at least one episode'
                            : 'this title'}{' '}
                          before starting to watch.
                        </>
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!isQueuedForWatching && (
                        <button
                          type="button"
                          onClick={() => onStatusChange(item, 'To-Watch')}
                          className="rounded-md bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-contrast)] whitespace-nowrap hover:opacity-90"
                        >
                          Queue Now
                        </button>
                      )}
                      {isQueuedForWatching && !isDownloaded && onDownloadAndWatch && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowQueueHint(false);
                            onDownloadAndWatch(item);
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-contrast)] whitespace-nowrap hover:opacity-90"
                        >
                          <Play className="h-3 w-3 fill-current" />
                          Download &amp; Watch
                        </button>
                      )}
                      {!isDownloaded && (
                        <button
                          type="button"
                          onClick={() => onFieldChange(item, 'downloaded', 'All')}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--signal-download)] bg-[var(--signal-download)]/15 px-3 py-1.5 text-[11px] font-semibold text-[var(--signal-download)] whitespace-nowrap hover:bg-[var(--signal-download)] hover:text-[#0E1117]"
                        >
                          <Download className="h-3 w-3" />
                          Mark Downloaded
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {earlierUnwatched.length > 0 && item.status !== 'Watched' && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                    <span className="inline-flex items-center gap-2">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--signal-warn)]" />
                      <span>
                        <span className="font-mono font-semibold text-[var(--text)] tabular-nums">
                          {earlierUnwatched.length}
                        </span>{' '}
                        earlier {earlierUnwatched.length === 1 ? 'title' : 'titles'} in{' '}
                        {config.shortLabel} unwatched
                      </span>
                    </span>
                    {onJumpToItem && (
                      <button
                        type="button"
                        onClick={() => onJumpToItem(earlierUnwatched[0])}
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--accent)] hover:underline whitespace-nowrap"
                      >
                        Open #{earlierUnwatched[0].slNo}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Section 2: Downloaded Controls */}
              {downloadInfo && (
                <div className="mt-7 border-t border-[var(--border)] pt-6">
                  {item.format === 'Series' && seasons.length > 0 ? (
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xs font-semibold text-[var(--text)]">
                            Downloads
                          </span>
                          <span className="font-mono text-[11px] font-medium text-[var(--signal-download)] tabular-nums">
                            {downloadInfo.totalDownloaded}/{downloadInfo.totalEpisodes} eps
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onFieldChange(
                              item,
                              'downloaded',
                              downloadInfo.state === 'all' ? '' : 'All'
                            )
                          }
                          className={`inline-flex h-8 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                            downloadInfo.state === 'all'
                              ? 'border-[var(--signal-download)] bg-[var(--signal-download)] text-[#0E1117]'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <Download className="h-3.5 w-3.5" />
                          {downloadInfo.state === 'all' ? 'Clear All' : 'Download All'}
                        </button>
                      </div>

                      <div className="mt-4 divide-y divide-[var(--border)]">
                        {seasons.map((s) => {
                          const selected = new Set(downloadInfo.bySeason[s.season] || []);
                          const seasonComplete = selected.size >= s.episodes;

                          const toggleSeason = () => {
                            const nextBySeason: Record<number, number[]> = {
                              ...downloadInfo.bySeason,
                            };
                            if (seasonComplete) {
                              delete nextBySeason[s.season];
                            } else {
                              nextBySeason[s.season] = Array.from(
                                { length: s.episodes },
                                (_, i) => i + 1
                              );
                            }
                            onFieldChange(
                              item,
                              'downloaded',
                              serializeDownloaded(nextBySeason, seasons)
                            );
                          };

                          const toggleEpisode = (epNum: number) => {
                            const nextBySeason: Record<number, number[]> = {
                              ...downloadInfo.bySeason,
                            };
                            const nextSet = new Set(nextBySeason[s.season] || []);
                            if (nextSet.has(epNum)) {
                              nextSet.delete(epNum);
                            } else {
                              nextSet.add(epNum);
                            }
                            if (nextSet.size === 0) {
                              delete nextBySeason[s.season];
                            } else {
                              nextBySeason[s.season] = Array.from(nextSet).sort((a, b) => a - b);
                            }
                            onFieldChange(
                              item,
                              'downloaded',
                              serializeDownloaded(nextBySeason, seasons)
                            );
                          };

                          return (
                            <div key={s.season} className="py-3.5 first:pt-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-xs text-[var(--text)] tabular-nums">
                                  Season {s.season}{' '}
                                  <span className="text-[var(--text-subtle)]">
                                    ({selected.size}/{s.episodes})
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  onClick={toggleSeason}
                                  className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                    seasonComplete
                                      ? 'border-[var(--signal-download)] bg-[var(--signal-download)]/15 text-[var(--signal-download)]'
                                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                                  }`}
                                >
                                  {seasonComplete ? 'Downloaded' : 'Whole Season'}
                                </button>
                              </div>

                              <div className="mt-2.5 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                                {Array.from({ length: s.episodes }, (_, i) => i + 1).map((epNum) => {
                                  const isDown = selected.has(epNum);
                                  return (
                                    <button
                                      key={epNum}
                                      type="button"
                                      onClick={() => toggleEpisode(epNum)}
                                      aria-label={`Season ${s.season} Episode ${epNum} ${isDown ? 'downloaded' : 'not downloaded'}`}
                                      aria-pressed={isDown}
                                      className={`inline-flex h-7 min-w-[30px] items-center justify-center rounded-sm border px-1.5 font-mono text-[11px] tabular-nums transition-colors ${
                                        isDown
                                          ? 'border-[var(--signal-download)] bg-[var(--signal-download)] text-[#0E1117] font-semibold'
                                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                                      }`}
                                    >
                                      {epNum}
                                    </button>
                                  );
                                })}
                              </div>

                              {/* Season-by-season watch log */}
                              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)]/60 pt-2.5">
                                <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                                  S{s.season} Log
                                </span>
                                <select
                                  aria-label={`Season ${s.season} watch status`}
                                  value={seasonLogs[s.season]?.status || 'Unwatched'}
                                  onChange={(e) => {
                                    const nextStatus = e.target.value as WatchStatus;
                                    updateSeasonLog(s.season, {
                                      status: nextStatus,
                                      dateStarted:
                                        nextStatus === 'Watching' && !seasonLogs[s.season]?.dateStarted
                                          ? todayIso()
                                          : seasonLogs[s.season]?.dateStarted || '',
                                      dateWatched:
                                        nextStatus === 'Watched' && !seasonLogs[s.season]?.dateWatched
                                          ? todayIso()
                                          : seasonLogs[s.season]?.dateWatched || '',
                                    });
                                  }}
                                  className="h-7 rounded-sm border border-[var(--border)] bg-[var(--bg)] px-2 text-[11px] text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                                >
                                  <option value="Unwatched">Unwatched</option>
                                  <option value="To-Watch">To-Watch</option>
                                  <option value="Watching">Watching</option>
                                  <option value="Watched">Watched</option>
                                </select>
                                {(seasonLogs[s.season]?.status === 'Watching' ||
                                  seasonLogs[s.season]?.status === 'Watched') && (
                                  <>
                                    <input
                                      type="date"
                                      aria-label={`Season ${s.season} start date`}
                                      value={seasonLogs[s.season]?.dateStarted || ''}
                                      onChange={(e) =>
                                        updateSeasonLog(s.season, { dateStarted: e.target.value })
                                      }
                                      className="h-7 rounded-sm border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[10px] text-[var(--text)] tabular-nums"
                                    />
                                    <span className="font-mono text-[10px] text-[var(--text-subtle)]">–</span>
                                    <input
                                      type="date"
                                      aria-label={`Season ${s.season} finished date`}
                                      value={seasonLogs[s.season]?.dateWatched || ''}
                                      onChange={(e) =>
                                        updateSeasonLog(s.season, { dateWatched: e.target.value })
                                      }
                                      className="h-7 rounded-sm border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-[10px] text-[var(--text)] tabular-nums"
                                    />
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-xs font-semibold text-[var(--text)]">
                        Offline Copy
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onFieldChange(
                            item,
                            'downloaded',
                            downloadInfo.state === 'all' ? '' : 'All'
                          )
                        }
                        className={`inline-flex h-9 items-center justify-center gap-2 rounded-md border px-4 text-xs font-medium transition-colors ${
                          downloadInfo.state === 'all'
                            ? 'border-[var(--signal-download)] bg-[var(--signal-download)] text-[#0E1117] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloadInfo.state === 'all'
                          ? 'Downloaded'
                          : `Mark ${item.format} Downloaded`}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Section 3: Episode Progress Slider (Series) */}
              {item.format === 'Series' && maxEpisodes > 0 && (
                <div className="mt-7 border-t border-[var(--border)] pt-6">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="episode-slider"
                      className="text-xs font-semibold text-[var(--text)]"
                    >
                      Episode Progress
                    </label>
                    <span className="font-mono text-xs font-medium text-[var(--text)] tabular-nums">
                      {progressDraft} / {maxEpisodes}
                    </span>
                  </div>
                  <input
                    id="episode-slider"
                    type="range"
                    min={0}
                    max={maxEpisodes}
                    value={progressDraft}
                    onChange={(e) => setProgressDraft(Number(e.target.value))}
                    onMouseUp={(e) => commitProgress(Number((e.target as HTMLInputElement).value))}
                    onTouchEnd={(e) => commitProgress(Number((e.target as HTMLInputElement).value))}
                    onKeyUp={(e) => {
                      if (
                        [
                          'ArrowLeft',
                          'ArrowRight',
                          'ArrowUp',
                          'ArrowDown',
                          'Home',
                          'End',
                          'PageUp',
                          'PageDown',
                        ].includes(e.key)
                      ) {
                        commitProgress(Number((e.target as HTMLInputElement).value));
                      }
                    }}
                    className="mt-3 w-full"
                    style={{ accentColor: 'var(--accent)' }}
                  />
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[var(--text-subtle)]">
                    <span>Start</span>
                    <button
                      type="button"
                      onClick={() => commitProgress(Math.min(maxEpisodes, progressDraft + 1))}
                      className="font-medium text-[var(--accent)] hover:underline"
                    >
                      +1 Episode
                    </button>
                    <span>Finale</span>
                  </div>
                  {nextEpisode && progressDraft < maxEpisodes && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 py-2 font-mono text-[11px]">
                      <span className="text-[var(--text)]">
                        <span className="text-[var(--accent)] font-semibold">
                          Up Next · S{String(nextEpisode.seasonNumber).padStart(2, '0')}E
                          {String(nextEpisode.episodeInSeason).padStart(2, '0')}
                        </span>
                        {nextEpisode.info?.name ? (
                          <span className="text-[var(--text-muted)]">
                            {' '}
                            · &ldquo;{nextEpisode.info.name}&rdquo;
                          </span>
                        ) : null}
                      </span>
                      {nextEpisode.info?.runtime ? (
                        <span className="text-[var(--text-subtle)] tabular-nums">
                          {nextEpisode.info.runtime}m
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              )}

              {/* Section 4: Rating & Watch Dates */}
              <div className="mt-7 border-t border-[var(--border)] pt-6">
                {item.format === 'Series' ? (
                  <div className="space-y-5">
                    <div>
                      <span className="text-xs font-semibold text-[var(--text)]">
                        Rating
                      </span>
                      <HalfStarRating
                        value={item.rating}
                        onChange={(next) => onFieldChange(item, 'rating', next)}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text)]">
                          Watch Dates
                        </span>
                        {formatWatchSpan(startDateDraft, dateDraft) && (
                          <span className="font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                            {formatWatchSpan(startDateDraft, dateDraft)}
                          </span>
                        )}
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="date-started"
                              className="text-[11px] text-[var(--text-muted)]"
                            >
                              Start Date
                            </label>
                            <div className="flex items-center gap-2 font-mono text-[10px]">
                              {startDateDraft !== todayIso() && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const t = todayIso();
                                    setStartDateDraft(t);
                                    onFieldChange(item, 'dateStarted', t);
                                  }}
                                  className="text-[var(--accent)] hover:underline"
                                >
                                  Today
                                </button>
                              )}
                              {startDateDraft && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStartDateDraft('');
                                    onFieldChange(item, 'dateStarted', '');
                                  }}
                                  className="text-[var(--text-subtle)] hover:text-[var(--text)] hover:underline"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="relative mt-1">
                            <Calendar className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                            <input
                              id="date-started"
                              type="date"
                              max={dateDraft || undefined}
                              value={startDateDraft}
                              onChange={(e) => {
                                const next = e.target.value;
                                setStartDateDraft(next);
                                onFieldChange(item, 'dateStarted', next);
                              }}
                              className={`h-9 w-full rounded-md border bg-[var(--bg)] pr-2.5 pl-8 font-mono text-xs text-[var(--text)] focus:outline-none tabular-nums ${
                                hasReversedSeriesDates
                                  ? 'border-[var(--signal-warn)]'
                                  : 'border-[var(--border)] focus:border-[var(--accent)]'
                              }`}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <label
                              htmlFor="date-watched"
                              className="text-[11px] text-[var(--text-muted)]"
                            >
                              End Date
                            </label>
                            <div className="flex items-center gap-2 font-mono text-[10px]">
                              {dateDraft !== todayIso() && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const t = todayIso();
                                    setDateDraft(t);
                                    onFieldChange(item, 'dateWatched', t);
                                  }}
                                  className="text-[var(--accent)] hover:underline"
                                >
                                  Today
                                </button>
                              )}
                              {dateDraft && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDateDraft('');
                                    onFieldChange(item, 'dateWatched', '');
                                  }}
                                  className="text-[var(--text-subtle)] hover:text-[var(--text)] hover:underline"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="relative mt-1">
                            <Calendar className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                            <input
                              id="date-watched"
                              type="date"
                              min={startDateDraft || undefined}
                              value={dateDraft}
                              onChange={(e) => {
                                const next = e.target.value;
                                setDateDraft(next);
                                onFieldChange(item, 'dateWatched', next);
                              }}
                              className={`h-9 w-full rounded-md border bg-[var(--bg)] pr-2.5 pl-8 font-mono text-xs text-[var(--text)] focus:outline-none tabular-nums ${
                                hasReversedSeriesDates
                                  ? 'border-[var(--signal-warn)]'
                                  : 'border-[var(--border)] focus:border-[var(--accent)]'
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                      {hasReversedSeriesDates && (
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[var(--signal-warn)]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          End date is earlier than start date.
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div>
                      <span className="text-xs font-semibold text-[var(--text)]">
                        Rating
                      </span>
                      <HalfStarRating
                        value={item.rating}
                        onChange={(next) => onFieldChange(item, 'rating', next)}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="date-watched"
                          className="text-xs font-semibold text-[var(--text)]"
                        >
                          Date Watched
                        </label>
                        <div className="flex items-center gap-2 font-mono text-[10px]">
                          {dateDraft !== todayIso() && (
                            <button
                              type="button"
                              onClick={() => {
                                const t = todayIso();
                                setDateDraft(t);
                                onFieldChange(item, 'dateWatched', t);
                              }}
                              className="text-[var(--accent)] hover:underline"
                            >
                              Today
                            </button>
                          )}
                          {dateDraft && (
                            <button
                              type="button"
                              onClick={() => {
                                setDateDraft('');
                                onFieldChange(item, 'dateWatched', '');
                              }}
                              className="text-[var(--text-subtle)] hover:text-[var(--text)] hover:underline"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="relative mt-2.5">
                        <Calendar className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                        <input
                          id="date-watched"
                          type="date"
                          value={dateDraft}
                          onChange={(e) => {
                            const next = e.target.value;
                            setDateDraft(next);
                            onFieldChange(item, 'dateWatched', next);
                          }}
                          className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pr-2.5 pl-8 font-mono text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none tabular-nums"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Section 5: Notes */}
              <div className="mt-7 border-t border-[var(--border)] pt-6">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="item-notes"
                    className="text-xs font-semibold text-[var(--text)]"
                  >
                    Screening Notes
                  </label>
                  {notesDraft !== item.notes && (
                    <button
                      type="button"
                      onClick={() => onFieldChange(item, 'notes', notesDraft)}
                      className="text-xs font-medium text-[var(--accent)] hover:underline"
                    >
                      Save notes
                    </button>
                  )}
                </div>
                <textarea
                  id="item-notes"
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  onBlur={() => {
                    if (notesDraft !== item.notes) {
                      onFieldChange(item, 'notes', notesDraft);
                    }
                  }}
                  placeholder="Write a reflection, favorite scene, or rewatch cue…"
                  className="mt-2.5 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-sm leading-relaxed text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              {/* Section 5b: Personal Tags / Moods */}
              <div className="mt-7 border-t border-[var(--border)] pt-6">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                  <Tag className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                  Tags / Moods
                </span>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {TAG_PRESETS.map((preset) => {
                    const active = itemTags.some((t) => t.toLowerCase() === preset.toLowerCase());
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => toggleItemTag(preset)}
                        className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                        }`}
                      >
                        #{preset}
                      </button>
                    );
                  })}
                  {itemTags
                    .filter((t) => !TAG_PRESETS.some((p) => p.toLowerCase() === t.toLowerCase()))
                    .map((custom) => (
                      <button
                        key={custom}
                        type="button"
                        onClick={() => toggleItemTag(custom)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)] bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent)]"
                      >
                        #{custom}
                        <X className="h-2.5 w-2.5" />
                      </button>
                    ))}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    value={customTagDraft}
                    onChange={(e) => setCustomTagDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomItemTag();
                      }
                    }}
                    placeholder="Add custom tag…"
                    className="h-8 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomItemTag}
                    className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                  >
                    Add
                  </button>
                </div>
              </div>

              {/* Section 5c: Rewatch Log */}
              <div className="mt-7 border-t border-[var(--border)] pt-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                    <Repeat2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Rewatch Log
                    {itemRewatches.length > 0 && (
                      <span className="font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                        ({itemRewatches.length})
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => addRewatchDate(todayIso())}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--accent)]/50 bg-[var(--accent-soft)] px-2.5 text-[11px] font-semibold text-[var(--accent)] hover:opacity-85"
                  >
                    <Plus className="h-3 w-3" />
                    Log Rewatch Today
                  </button>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="Custom rewatch date"
                    value={rewatchDateDraft}
                    onChange={(e) => setRewatchDateDraft(e.target.value)}
                    className="h-8 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => addRewatchDate(rewatchDateDraft)}
                    className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                  >
                    Add Date
                  </button>
                </div>

                {itemRewatches.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {itemRewatches.map((d, idx) => (
                      <span
                        key={`${d}-${idx}`}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 font-mono text-[11px] text-[var(--text)] tabular-nums"
                      >
                        {formatShortDate(d)}
                        <button
                          type="button"
                          onClick={() => removeRewatchAt(idx)}
                          aria-label={`Remove rewatch on ${d}`}
                          className="text-[var(--text-subtle)] hover:text-[var(--signal-danger)]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Section 6: Move to another collection */}
              <div className="mt-7 border-t border-[var(--border)] pt-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
                    <ArrowRightLeft className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                    Move Collection
                  </span>
                  <button
                    type="button"
                    onClick={onOpenCreateList}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New List
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_auto]">
                  <select
                    aria-label="Destination list"
                    value={moveTarget}
                    onChange={(e) => setMoveTarget(e.target.value)}
                    className="h-9 w-full min-w-0 truncate rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {destinationOptions.map((name) => (
                      <option key={name} value={name}>
                        {getListConfig(name, customLists).shortLabel}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Position in destination list"
                    value={movePosition}
                    onChange={(e) => setMovePosition(e.target.value)}
                    className="h-9 w-full min-w-0 truncate rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 font-mono text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none tabular-nums"
                  >
                    <option value="end">End (#{destinationItems.length + 1})</option>
                    {destinationItems.map((dest, idx) => (
                      <option key={dest.id} value={String(idx)}>
                        #{idx + 1} · Before &ldquo;
                        {dest.title.length > 34 ? `${dest.title.slice(0, 32)}…` : dest.title}
                        &rdquo;
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    disabled={!moveTarget}
                    onClick={handleConfirmMove}
                    className="h-9 shrink-0 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 disabled:opacity-35 whitespace-nowrap"
                  >
                    Move
                  </button>
                </div>
              </div>

              {/* Section 7: Delete Title */}
              <div className="mt-7 border-t border-[var(--border)] pt-5">
                {!confirmDeleteOpen ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-md text-xs font-medium text-[var(--text-subtle)] transition-colors hover:text-[var(--signal-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete title from {config.shortLabel}
                  </button>
                ) : (
                  <div className="flex flex-col gap-3 rounded-md border border-[var(--signal-danger)]/40 bg-[var(--bg)] p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-[var(--text-muted)]">
                      Remove <span className="font-semibold text-[var(--text)]">&ldquo;{item.title}&rdquo;</span> from {config.shortLabel}?
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteOpen(false)}
                        className="h-8 rounded-md border border-[var(--border)] px-3 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteOpen(false);
                          onDeleteItem(item);
                        }}
                        className="h-8 rounded-md bg-[var(--signal-danger)] px-3.5 text-xs font-semibold text-[#0E1117] transition-opacity hover:opacity-90"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <p className="mt-6 border-t border-[var(--border)]/60 pt-4 font-mono text-[10px] text-[var(--text-subtle)]">
                Shortcuts: ←/→ Prev/Next in {config.shortLabel} · D Download
                {item.format === 'Series' && maxEpisodes > 0 ? ' · + Next Ep' : ''} · Esc Close
              </p>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
