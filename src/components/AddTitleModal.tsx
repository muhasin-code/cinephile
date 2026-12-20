import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Plus, Search, Sparkles, X } from 'lucide-react';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  TitleFormat,
  TmdbSearchResult,
  WatchStatus,
} from '../types/cinephile';
import { getListConfig, TAG_PRESETS } from '../lib/constants';
import { fetchTmdbFullDetails, hasTmdbKey, searchTmdbMulti } from '../lib/tmdb';
import {
  formatHours,
  normalizeTitleKey,
  parseTags,
  serializeTags,
  todayIso,
} from '../lib/parsers';

interface AddTitleModalProps {
  open: boolean;
  defaultFranchise: FranchiseId;
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  items: CatalogItem[];
  onClose: () => void;
  onOpenCreateList: () => void;
  onSubmit: (
    tab: FranchiseId,
    item: Omit<CatalogItem, 'id' | 'tab' | 'sheetRow' | 'watchOrder' | 'slNo'>,
    insertAtIndex: number
  ) => void;
}

export function AddTitleModal({
  open,
  defaultFranchise,
  listNames,
  customLists,
  items,
  onClose,
  onOpenCreateList,
  onSubmit,
}: AddTitleModalProps) {
  const [tab, setTab] = useState<FranchiseId>(defaultFranchise);
  const [insertAt, setInsertAt] = useState<string>('end');
  const [format, setFormat] = useState<TitleFormat>('Movie');
  const [title, setTitle] = useState('');

  const [releaseYear, setReleaseYear] = useState('');
  const [duration, setDuration] = useState('');

  const [startYear, setStartYear] = useState('');
  const [endYear, setEndYear] = useState('');
  const [isOngoing, setIsOngoing] = useState(false);
  const [numSeasons, setNumSeasons] = useState(1);
  const [episodesPerSeason, setEpisodesPerSeason] = useState<number[]>([8]);
  const [avgEpisodeMins, setAvgEpisodeMins] = useState('');

  const [era, setEra] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const [status, setStatus] = useState<WatchStatus>('Unwatched');
  const [dateStarted, setDateStarted] = useState('');
  const [dateFinished, setDateFinished] = useState('');
  const [notes, setNotes] = useState('');
  const [suggestions, setSuggestions] = useState<TmdbSearchResult[]>([]);
  const [autoFilling, setAutoFilling] = useState(false);
  const tmdbEnabled = hasTmdbKey();

  const tabItems = useMemo(
    () =>
      items
        .filter((i) => i.tab === tab)
        .sort((a, b) => a.watchOrder - b.watchOrder),
    [items, tab]
  );

  const duplicateMatches = useMemo(() => {
    const key = normalizeTitleKey(title);
    if (key.length < 2) return [];
    return items.filter((i) => normalizeTitleKey(i.title) === key).slice(0, 3);
  }, [items, title]);

  useEffect(() => {
    if (open) {
      setTab(defaultFranchise);
      setInsertAt('end');
    }
  }, [open, defaultFranchise]);

  useEffect(() => {
    setInsertAt('end');
  }, [tab]);

  const handleSeasonCountChange = (raw: string) => {
    const parsed = parseInt(raw, 10);
    const nextCount = isNaN(parsed) ? 1 : Math.min(30, Math.max(1, parsed));
    setNumSeasons(nextCount);
    setEpisodesPerSeason((prev) => {
      if (nextCount <= prev.length) return prev.slice(0, nextCount);
      const fallback = prev[prev.length - 1] || 8;
      return [...prev, ...Array(nextCount - prev.length).fill(fallback)];
    });
  };

  const handleEpisodeCountChange = (seasonIdx: number, raw: string) => {
    const parsed = parseInt(raw, 10);
    const nextVal = isNaN(parsed) ? 0 : Math.min(200, Math.max(0, parsed));
    setEpisodesPerSeason((prev) => prev.map((v, i) => (i === seasonIdx ? nextVal : v)));
  };

  const totalEpisodes = episodesPerSeason.reduce((sum, n) => sum + (n || 0), 0);
  const parsedAvgMins = parseFloat(avgEpisodeMins);
  const totalSeriesMinutes =
    !isNaN(parsedAvgMins) && parsedAvgMins > 0 && totalEpisodes > 0
      ? Math.round(parsedAvgMins * totalEpisodes)
      : 0;

  useEffect(() => {
    if (!open || !tmdbEnabled || title.trim().length < 3) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      const res = await searchTmdbMulti(title);
      setSuggestions(res.slice(0, 4));
    }, 350);
    return () => clearTimeout(timer);
  }, [title, open, tmdbEnabled]);

  const applySuggestion = async (s: TmdbSearchResult) => {
    setTitle(s.title);
    const nextFmt: TitleFormat = s.mediaType === 'tv' ? 'Series' : 'Movie';
    setFormat(nextFmt);
    if (nextFmt === 'Series') {
      if (s.year) setStartYear(s.year);
    } else if (s.year) {
      setReleaseYear(s.year);
    }
    setSuggestions([]);

    setAutoFilling(true);
    try {
      const full = await fetchTmdbFullDetails(s.tmdbId, s.mediaType);
      if (full) {
        if (nextFmt === 'Series') {
          if (full.startYear) setStartYear(full.startYear);
          setIsOngoing(full.isOngoing);
          if (!full.isOngoing && full.endYear) setEndYear(full.endYear);
          if (full.runtimeMinutes) setAvgEpisodeMins(String(full.runtimeMinutes));
          if (full.episodesPerSeason.length > 0) {
            setNumSeasons(full.episodesPerSeason.length);
            setEpisodesPerSeason(full.episodesPerSeason);
          }
        } else {
          if (full.startYear) setReleaseYear(full.startYear);
          if (full.runtimeMinutes) setDuration(String(full.runtimeMinutes));
        }
      }
    } finally {
      setAutoFilling(false);
    }
  };

  const toggleTag = (tag: string) => {
    setTags((prev) => {
      const lower = tag.toLowerCase();
      if (prev.some((t) => t.toLowerCase() === lower)) {
        return prev.filter((t) => t.toLowerCase() !== lower);
      }
      return [...prev, tag];
    });
  };

  const addCustomTag = () => {
    const cleaned = customTagInput.trim();
    if (!cleaned) return;
    setTags((prev) => parseTags([...prev, cleaned].join(',')));
    setCustomTagInput('');
  };

  const resetForm = () => {
    setTitle('');
    setReleaseYear('');
    setDuration('');
    setStartYear('');
    setEndYear('');
    setIsOngoing(false);
    setNumSeasons(1);
    setEpisodesPerSeason([8]);
    setAvgEpisodeMins('');
    setEra('');
    setTags([]);
    setCustomTagInput('');
    setNotes('');
    setStatus('Unwatched');
    setDateStarted('');
    setDateFinished('');
    setInsertAt('end');
    setSuggestions([]);
    setAutoFilling(false);
  };

  const hasReversedSeriesDates =
    format === 'Series' &&
    status === 'Watched' &&
    Boolean(dateStarted && dateFinished && dateFinished < dateStarted);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || hasReversedSeriesDates) return;

    const insertIndex =
      insertAt === 'end'
        ? tabItems.length
        : Math.min(tabItems.length, Math.max(0, parseInt(insertAt, 10) || 0));

    let finalReleaseDate = 'TBD';
    let finalDuration = 'TBD';
    let finalDetails = 'N/A';

    if (format === 'Series') {
      const sy = startYear.trim();
      const ey = endYear.trim();
      if (sy) {
        if (isOngoing) {
          finalReleaseDate = `${sy}–Present`;
        } else if (ey && ey !== sy) {
          finalReleaseDate = `${sy}–${ey}`;
        } else {
          finalReleaseDate = sy;
        }
      } else if (isOngoing) {
        finalReleaseDate = 'Present';
      }

      if (!isNaN(parsedAvgMins) && parsedAvgMins > 0) {
        finalDuration = `~${Math.round(parsedAvgMins)} min/ep`;
      }

      if (numSeasons === 1) {
        const eps = episodesPerSeason[0] || 0;
        finalDetails = eps > 0 ? `S1, Eps 1-${eps}` : 'S1';
      } else {
        const breakdown = episodesPerSeason
          .map((count, i) => `S${i + 1}: ${count}`)
          .join(', ');
        finalDetails = `${numSeasons} Seasons · ${breakdown}`;
      }
    } else {
      finalReleaseDate = releaseYear.trim() || 'TBD';
      const rawDur = duration.trim();
      if (rawDur) {
        finalDuration = /^\d+$/.test(rawDur) ? `${rawDur} min` : rawDur;
      }
    }

    onSubmit(
      tab,
      {
        title: title.trim(),
        format,
        details: finalDetails,
        releaseDate: finalReleaseDate,
        duration: finalDuration,
        era: era.trim(),
        notes: notes.trim(),
        status,
        rating: 0,
        dateStarted:
          format === 'Series'
            ? dateStarted || (status === 'Watching' ? todayIso() : '')
            : '',
        dateWatched:
          status === 'Watched' ? dateFinished || todayIso() : '',
        progress: status === 'Watched' && format === 'Series' ? totalEpisodes : 0,
        tags: serializeTags(tags),
        rewatches: '',
        seasonLogs: '',
      },
      insertIndex
    );

    resetForm();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Add title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl shadow-black/50 sm:p-7"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
                  New Title
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-medium text-[var(--text)]">
                  Add to Screening Room
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-5">
              {/* Target list */}
              <div>
                <span className="text-xs font-medium text-[var(--text)]">
                  Collection
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {listNames.map((id) => {
                    const lc = getListConfig(id, customLists);
                    const active = tab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setTab(id)}
                        className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]'
                        }`}
                      >
                        {lc.shortLabel}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onOpenCreateList}
                    className="inline-flex items-center gap-1 rounded-md border border-dashed border-[var(--accent)]/60 px-2.5 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New List
                  </button>
                </div>
              </div>

              {/* Position in selected list */}
              <div>
                <label
                  htmlFor="insert-position"
                  className="text-xs font-medium text-[var(--text)]"
                >
                  Order in {getListConfig(tab, customLists).shortLabel}
                </label>
                <select
                  id="insert-position"
                  value={insertAt}
                  onChange={(e) => setInsertAt(e.target.value)}
                  className="mt-1.5 h-9 w-full min-w-0 truncate rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none tabular-nums"
                >
                  <option value="end">
                    At the end (#{tabItems.length + 1}) — default
                  </option>
                  {tabItems.map((existing, idx) => (
                    <option key={existing.id} value={String(idx)}>
                      #{idx + 1} · Before &ldquo;
                      {existing.title.length > 34
                        ? `${existing.title.slice(0, 32)}…`
                        : existing.title}
                      &rdquo;
                    </option>
                  ))}
                </select>
              </div>

              {/* Format & Status */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="add-format"
                    className="text-xs font-medium text-[var(--text)]"
                  >
                    Format
                  </label>
                  <select
                    id="add-format"
                    value={format}
                    onChange={(e) => setFormat(e.target.value as TitleFormat)}
                    className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="Movie">Movie</option>
                    <option value="Series">Series</option>
                    <option value="Short">Short</option>
                    <option value="Special">Special</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="add-status"
                    className="text-xs font-medium text-[var(--text)]"
                  >
                    Status
                  </label>
                  <select
                    id="add-status"
                    value={status}
                    onChange={(e) => {
                      const next = e.target.value as WatchStatus;
                      setStatus(next);
                      if (next === 'Watched' && !dateFinished) {
                        setDateFinished(todayIso());
                      }
                    }}
                    className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    <option value="Unwatched">Unwatched</option>
                    <option value="To-Watch">To-Watch (Queue)</option>
                    <option value="Watched">Watched</option>
                  </select>
                </div>
              </div>

              <p className="-mt-2 text-[11px] text-[var(--text-subtle)]">
                To start watching a title, add it as <span className="font-medium text-[var(--text-muted)]">To-Watch</span> first so queue order stays intact.
              </p>

              {status === 'Watched' && format === 'Series' && (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="add-date-started"
                        className="text-xs font-medium text-[var(--text)]"
                      >
                        Start Date
                      </label>
                      <input
                        id="add-date-started"
                        type="date"
                        max={dateFinished || undefined}
                        value={dateStarted}
                        onChange={(e) => setDateStarted(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="add-date-finished"
                        className="text-xs font-medium text-[var(--text)]"
                      >
                        End Date
                      </label>
                      <input
                        id="add-date-finished"
                        type="date"
                        min={dateStarted || undefined}
                        value={dateFinished}
                        onChange={(e) => setDateFinished(e.target.value)}
                        className={`mt-1.5 h-9 w-full rounded-md border bg-[var(--bg)] px-3 font-mono text-xs text-[var(--text)] tabular-nums focus:outline-none ${
                          hasReversedSeriesDates
                            ? 'border-[var(--signal-warn)]'
                            : 'border-[var(--border)] focus:border-[var(--accent)]'
                        }`}
                      />
                    </div>
                  </div>
                  {hasReversedSeriesDates && (
                    <p className="text-[11px] text-[var(--signal-warn)]">
                      End date cannot be earlier than start date.
                    </p>
                  )}
                </div>
              )}

              {status === 'Watched' && format !== 'Series' && (
                <div>
                  <label
                    htmlFor="add-date-watched"
                    className="text-xs font-medium text-[var(--text)]"
                  >
                    Date Watched
                  </label>
                  <input
                    id="add-date-watched"
                    type="date"
                    value={dateFinished}
                    onChange={(e) => setDateFinished(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              )}

              {/* Title + TMDB autocomplete */}
              <div className="relative">
                <label
                  htmlFor="add-title"
                  className="text-xs font-medium text-[var(--text)]"
                >
                  Title
                </label>
                <div className="relative mt-1.5">
                  {tmdbEnabled && (
                    <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                  )}
                  <input
                    id="add-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={format === 'Series' ? 'e.g. Severance' : 'e.g. Dune: Part Two'}
                    autoFocus
                    className={`h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pr-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none ${
                      tmdbEnabled ? 'pl-9' : 'pl-3'
                    }`}
                  />
                </div>
                {suggestions.length > 0 && (
                  <div className="mt-1.5 divide-y divide-[var(--border)] overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)]">
                    {suggestions.map((s) => (
                      <button
                        key={`${s.mediaType}-${s.tmdbId}`}
                        type="button"
                        onClick={() => applySuggestion(s)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--surface-elevated)]"
                      >
                        <span className="truncate font-medium text-[var(--text)]">
                          {s.title}
                        </span>
                        <span className="ml-2 shrink-0 font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                          {s.mediaType === 'tv' ? 'Series' : 'Movie'} · {s.year || 'TBD'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                {duplicateMatches.length > 0 && (
                  <div className="mt-2 flex items-start gap-2 rounded-md border border-[var(--signal-warn)]/50 bg-[var(--bg)] px-3 py-2 text-xs text-[var(--signal-warn)]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <div>
                      Already in{' '}
                      {duplicateMatches.map((m, idx) => (
                        <span key={m.id}>
                          {idx > 0 ? ', ' : ''}
                          <span className="font-semibold text-[var(--text)]">
                            {getListConfig(m.tab, customLists).shortLabel}
                          </span>{' '}
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            (#{m.slNo} · {m.status})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {autoFilling && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--accent)]">
                    <Sparkles className="h-3 w-3 animate-pulse" />
                    Auto-filling runtime &amp; seasons from TMDB…
                  </p>
                )}
              </div>

              {/* Conditional Movie vs Series fields */}
              {format === 'Series' ? (
                <div className="space-y-4 border-y border-[var(--border)] py-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="series-start-year"
                        className="text-xs font-medium text-[var(--text)]"
                      >
                        Year Start
                      </label>
                      <input
                        id="series-start-year"
                        type="text"
                        inputMode="numeric"
                        value={startYear}
                        onChange={(e) => setStartYear(e.target.value)}
                        placeholder="2022"
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="series-end-year"
                          className="text-xs font-medium text-[var(--text)]"
                        >
                          Year End
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={isOngoing}
                            onChange={(e) => setIsOngoing(e.target.checked)}
                            style={{ accentColor: 'var(--accent)' }}
                          />
                          Present
                        </label>
                      </div>
                      <input
                        id="series-end-year"
                        type="text"
                        inputMode="numeric"
                        disabled={isOngoing}
                        value={isOngoing ? 'Present' : endYear}
                        onChange={(e) => setEndYear(e.target.value)}
                        placeholder="2025"
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none disabled:opacity-50"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="series-seasons"
                        className="text-xs font-medium text-[var(--text)]"
                      >
                        Seasons
                      </label>
                      <input
                        id="series-seasons"
                        type="number"
                        min={1}
                        max={30}
                        value={numSeasons}
                        onChange={(e) => handleSeasonCountChange(e.target.value)}
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="series-avg-time"
                        className="text-xs font-medium text-[var(--text)]"
                      >
                        Avg Min / Episode
                      </label>
                      <input
                        id="series-avg-time"
                        type="number"
                        min={1}
                        max={300}
                        value={avgEpisodeMins}
                        onChange={(e) => setAvgEpisodeMins(e.target.value)}
                        placeholder="45"
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-[var(--text)]">
                        Episodes per Season
                      </span>
                      <span className="font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                        {totalEpisodes} eps
                        {totalSeriesMinutes > 0 ? ` · ~${formatHours(totalSeriesMinutes)}` : ''}
                      </span>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                      {episodesPerSeason.map((count, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5"
                        >
                          <label
                            htmlFor={`season-ep-${idx}`}
                            className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums"
                          >
                            S{idx + 1}
                          </label>
                          <input
                            id={`season-ep-${idx}`}
                            type="number"
                            min={0}
                            max={200}
                            value={count}
                            onChange={(e) => handleEpisodeCountChange(idx, e.target.value)}
                            className="w-12 bg-transparent text-right font-mono text-xs font-medium text-[var(--text)] tabular-nums focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="movie-year"
                      className="text-xs font-medium text-[var(--text)]"
                    >
                      Release Year
                    </label>
                    <input
                      id="movie-year"
                      type="text"
                      inputMode="numeric"
                      value={releaseYear}
                      onChange={(e) => setReleaseYear(e.target.value)}
                      placeholder="2025 or TBD"
                      className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="movie-duration"
                      className="text-xs font-medium text-[var(--text)]"
                    >
                      Duration
                    </label>
                    <input
                      id="movie-duration"
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="148 or 2h 28m"
                      className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Optional Era / Phase */}
              <div>
                <label
                  htmlFor="add-era"
                  className="text-xs font-medium text-[var(--text)]"
                >
                  Era / Phase <span className="font-normal text-[var(--text-subtle)]">(optional)</span>
                </label>
                <input
                  id="add-era"
                  type="text"
                  list="era-suggestions"
                  value={era}
                  onChange={(e) => setEra(e.target.value)}
                  placeholder="Leave blank if not part of a saga"
                  className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                />
                <datalist id="era-suggestions">
                  {Array.from(
                    new Set(
                      tabItems
                        .map((i) => i.era?.trim())
                        .filter((v): v is string => Boolean(v && v !== 'General'))
                    )
                  ).map((suggestion) => (
                    <option key={suggestion} value={suggestion} />
                  ))}
                </datalist>
              </div>

              {/* Personal Tags / Moods */}
              <div>
                <span className="text-xs font-medium text-[var(--text)]">
                  Tags / Moods <span className="font-normal text-[var(--text-subtle)]">(optional)</span>
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {TAG_PRESETS.map((preset) => {
                    const active = tags.some((t) => t.toLowerCase() === preset.toLowerCase());
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => toggleTag(preset)}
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
                </div>
                {tags.some((t) => !TAG_PRESETS.some((p) => p.toLowerCase() === t.toLowerCase())) && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {tags
                      .filter((t) => !TAG_PRESETS.some((p) => p.toLowerCase() === t.toLowerCase()))
                      .map((custom) => (
                        <button
                          key={custom}
                          type="button"
                          onClick={() => toggleTag(custom)}
                          className="inline-flex items-center gap-1 rounded-md border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent)]"
                        >
                          #{custom}
                          <X className="h-2.5 w-2.5" />
                        </button>
                      ))}
                  </div>
                )}
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    value={customTagInput}
                    onChange={(e) => setCustomTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomTag();
                      }
                    }}
                    placeholder="Add custom tag…"
                    className="h-8 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={addCustomTag}
                    className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="add-notes"
                  className="text-xs font-medium text-[var(--text)]"
                >
                  Notes
                </label>
                <textarea
                  id="add-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional watch notes…"
                  className="mt-1.5 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 rounded-md border border-[var(--border)] px-4 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={hasReversedSeriesDates}
                  className="h-9 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90 disabled:opacity-40"
                >
                  Add to {getListConfig(tab, customLists).shortLabel}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
