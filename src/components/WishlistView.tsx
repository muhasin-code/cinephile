import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Check, Clock, Flame, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  TmdbSearchResult,
  WishlistItem,
  WishlistPriority,
} from '../types/cinephile';
import { getListConfig } from '../lib/constants';
import { hasTmdbKey, posterUrlFromPath, searchTmdbMulti } from '../lib/tmdb';
import { normalizeTitleKey, todayIso } from '../lib/parsers';
import { PosterArt } from './PosterArt';
import { EmptyState } from './EmptyState';

interface WishlistViewProps {
  wishlist: WishlistItem[];
  catalogItems: CatalogItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  onAddWishlist: (item: Omit<WishlistItem, 'id' | 'sheetRow'>) => void;
  onRemoveWishlist: (item: WishlistItem) => void;
  onUpdatePriority: (item: WishlistItem, priority: WishlistPriority) => void;
  onMoveToFranchise: (item: WishlistItem, targetTab: FranchiseId, markWatched: boolean) => void;
  onOpenCreateList: () => void;
  externalAddOpen: boolean;
  onCloseExternalAdd: () => void;
}

export function WishlistView({
  wishlist,
  catalogItems,
  listNames,
  customLists,
  onAddWishlist,
  onRemoveWishlist,
  onUpdatePriority,
  onMoveToFranchise,
  onOpenCreateList,
  externalAddOpen,
  onCloseExternalAdd,
}: WishlistViewProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState<'all' | WishlistPriority>('all');
  const [movingItem, setMovingItem] = useState<WishlistItem | null>(null);
  const [moveMarkWatched, setMoveMarkWatched] = useState(false);
  const [targetFranchise, setTargetFranchise] = useState<FranchiseId>('Hollywood');

  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<TmdbSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState<TmdbSearchResult | null>(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualYear, setManualYear] = useState('');
  const [manualType, setManualType] = useState<'movie' | 'tv'>('movie');
  const [whereToWatch, setWhereToWatch] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<WishlistPriority>('normal');

  const tmdbEnabled = hasTmdbKey();
  const isModalOpen = addOpen || externalAddOpen;
  const currentYear = new Date().getFullYear();

  const closeAddModal = () => {
    setAddOpen(false);
    onCloseExternalAdd();
    setSelected(null);
    setSearchQuery('');
    setResults([]);
    setManualTitle('');
    setManualYear('');
    setWhereToWatch('');
    setNotes('');
    setPriority('normal');
  };

  useEffect(() => {
    if (!isModalOpen || !tmdbEnabled || searchQuery.trim().length < 2) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      const data = await searchTmdbMulti(searchQuery);
      setResults(data);
      setSearching(false);
    }, 320);
    return () => clearTimeout(timer);
  }, [searchQuery, isModalOpen, tmdbEnabled]);

  const duplicateMatches = useMemo(() => {
    const candidate = selected?.title || manualTitle.trim() || searchQuery.trim();
    const key = normalizeTitleKey(candidate);
    if (key.length < 2) return { catalog: [] as CatalogItem[], wishlist: [] as WishlistItem[] };
    return {
      catalog: catalogItems.filter((item) => normalizeTitleKey(item.title) === key),
      wishlist: wishlist.filter((w) => normalizeTitleKey(w.title) === key),
    };
  }, [selected, manualTitle, searchQuery, catalogItems, wishlist]);

  const counts = useMemo(() => {
    return {
      all: wishlist.length,
      high: wishlist.filter((w) => (w.priority || 'normal') === 'high').length,
      upcoming: wishlist.filter((w) => {
        const y = parseInt(w.year, 10);
        return (w.priority || 'normal') === 'upcoming' || (!isNaN(y) && y > currentYear);
      }).length,
      normal: wishlist.filter((w) => (w.priority || 'normal') === 'normal').length,
    };
  }, [wishlist, currentYear]);

  const filteredWishlist = useMemo(() => {
    const priorityRank: Record<WishlistPriority, number> = {
      high: 0,
      upcoming: 1,
      normal: 2,
    };
    return wishlist
      .filter((w) => {
        const p = w.priority || 'normal';
        if (priorityFilter === 'all') return true;
        if (priorityFilter === 'upcoming') {
          const y = parseInt(w.year, 10);
          return p === 'upcoming' || (!isNaN(y) && y > currentYear);
        }
        return p === priorityFilter;
      })
      .sort(
        (a, b) =>
          priorityRank[a.priority || 'normal'] - priorityRank[b.priority || 'normal']
      );
  }, [wishlist, priorityFilter, currentYear]);

  const handleConfirmAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const title = selected?.title || manualTitle.trim();
    if (!title) return;

    const effectiveYear = selected?.year || manualYear.trim();
    const parsedYear = parseInt(effectiveYear, 10);
    const resolvedPriority: WishlistPriority =
      priority === 'normal' && !isNaN(parsedYear) && parsedYear > currentYear
        ? 'upcoming'
        : priority;

    onAddWishlist({
      title,
      mediaType: selected?.mediaType || manualType,
      year: effectiveYear,
      tmdbId: selected?.tmdbId || null,
      posterPath: selected?.posterPath || '',
      backdropPath: selected?.backdropPath || '',
      overview: selected?.overview || '',
      whereToWatch: whereToWatch.trim(),
      notes: notes.trim(),
      addedAt: todayIso(),
      priority: resolvedPriority,
    });
    closeAddModal();
  };

  return (
    <div className="mx-auto max-w-[1440px] px-5 pt-10 sm:px-8 sm:pt-14 lg:px-12">
      <div className="mb-10 flex flex-col gap-6 border-b border-[var(--border)] pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
            Saved for Later
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.5rem,5vw,3.75rem)] font-medium leading-[1.0] tracking-[-0.02em] text-[var(--text)]">
            Wishlist
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">
            Track upcoming theatrical releases and recommendations before moving them into a collection.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 whitespace-nowrap sm:self-auto"
        >
          <Plus className="h-4 w-4 stroke-[2.2]" />
          Add Title
        </button>
      </div>

      {wishlist.length === 0 ? (
        <EmptyState
          title="Your wishlist is clear"
          description="Search TMDB or enter a title manually to keep track of future screenings."
          action={
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-[var(--accent)] px-5 py-2.5 text-xs font-semibold text-[var(--accent-contrast)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add your first title
            </button>
          }
        />
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
              {[
                { id: 'all' as const, label: `All (${counts.all})` },
                { id: 'high' as const, label: `High Priority (${counts.high})` },
                { id: 'upcoming' as const, label: `Upcoming (${counts.upcoming})` },
                { id: 'normal' as const, label: `Standard (${counts.normal})` },
              ].map((tab) => {
                const active = priorityFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPriorityFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                        : 'border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--text)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {filteredWishlist.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
              <p className="font-display text-xl font-medium text-[var(--text)]">
                No wishlist items match this filter
              </p>
              <button
                type="button"
                onClick={() => setPriorityFilter('all')}
                className="mt-3 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                Show all wishlist titles
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredWishlist.map((w) => {
                const y = parseInt(w.year, 10);
                const isFutureRelease = !isNaN(y) && y > currentYear;
                return (
                  <motion.article
                    layout
                    key={w.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--border-strong)]"
                  >
                    <div className="flex gap-4 p-4">
                      <div className="h-32 w-[86px] shrink-0 overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)]">
                        <PosterArt
                          title={w.title}
                          customLists={customLists}
                          label="Wishlist"
                          posterUrl={posterUrlFromPath(w.posterPath, 'w342')}
                          releaseDate={w.year}
                          format={w.mediaType === 'tv' ? 'Series' : 'Movie'}
                          className="!p-2"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[var(--text-subtle)] tabular-nums">
                          <span>
                            {w.mediaType === 'tv' ? 'Series' : 'Movie'}
                            {w.year ? ` · ${w.year}` : ''}
                          </span>
                          {w.priority === 'high' && (
                            <span className="inline-flex items-center gap-0.5 rounded-sm bg-[var(--accent-soft)] px-1.5 py-0.5 font-semibold text-[var(--accent)]">
                              <Flame className="h-2.5 w-2.5" />
                              High
                            </span>
                          )}
                          {(w.priority === 'upcoming' || (w.priority !== 'high' && isFutureRelease)) && (
                            <span className="inline-flex items-center gap-0.5 rounded-sm bg-[var(--signal-download)]/15 px-1.5 py-0.5 font-semibold text-[var(--signal-download)]">
                              <Clock className="h-2.5 w-2.5" />
                              Upcoming
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1 font-display text-xl font-medium leading-snug text-[var(--text)] line-clamp-2">
                          {w.title}
                        </h3>
                        {w.whereToWatch && (
                          <p className="mt-2 font-mono text-[11px] font-medium text-[var(--accent)]">
                            {w.whereToWatch}
                          </p>
                        )}
                        {w.notes && (
                          <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)] line-clamp-3">
                            {w.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--bg)]/30 px-3 py-1.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-subtle)]">
                        Priority
                      </span>
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: 'normal' as const, label: 'Standard' },
                            { id: 'high' as const, label: 'High' },
                            { id: 'upcoming' as const, label: 'Upcoming' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onUpdatePriority(w, opt.id)}
                            className={`rounded-sm px-2 py-0.5 font-mono text-[10px] transition-colors ${
                              (w.priority || 'normal') === opt.id
                                ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                                : 'text-[var(--text-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-auto flex items-center divide-x divide-[var(--border)] border-t border-[var(--border)] bg-[var(--bg)]/50">
                      <button
                        type="button"
                        onClick={() => {
                          setMovingItem(w);
                          setMoveMarkWatched(false);
                          setTargetFranchise(listNames[0] || 'Hollywood');
                        }}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)] whitespace-nowrap"
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                        Move
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMovingItem(w);
                          setMoveMarkWatched(true);
                          setTargetFranchise(listNames[0] || 'Hollywood');
                        }}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 text-xs font-medium text-[var(--signal-watched)] transition-colors hover:bg-[var(--signal-watched)]/15 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Watched
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveWishlist(w)}
                        aria-label={`Remove ${w.title} from wishlist`}
                        className="inline-flex h-9 w-10 items-center justify-center text-[var(--text-subtle)] transition-colors hover:bg-[var(--signal-danger)]/15 hover:text-[var(--signal-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Add to Wishlist Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeAddModal}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.99 }}
              className="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl shadow-black/50 sm:p-7"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
                <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                  Add to Wishlist
                </h2>
                <button
                  type="button"
                  onClick={closeAddModal}
                  aria-label="Close modal"
                  className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmAdd} className="mt-5 space-y-4">
                {tmdbEnabled ? (
                  <div>
                    <label className="text-xs font-medium text-[var(--text)]">
                      Search TMDB
                    </label>
                    <div className="relative mt-1.5">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-subtle)]" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setSelected(null);
                        }}
                        placeholder="Type a film or series title…"
                        autoFocus
                        className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] pr-3 pl-9 text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>

                    {searching && (
                      <p className="mt-2 font-mono text-[11px] text-[var(--text-muted)]">Searching TMDB…</p>
                    )}

                    {results.length > 0 && !selected && (
                      <div className="mt-2 max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--bg)]">
                        {results.map((r) => (
                          <button
                            key={`${r.mediaType}-${r.tmdbId}`}
                            type="button"
                            onClick={() => setSelected(r)}
                            className="flex w-full items-center gap-3 p-2.5 text-left transition-colors hover:bg-[var(--surface-elevated)]"
                          >
                            <div className="h-12 w-8 shrink-0 overflow-hidden rounded-sm border border-[var(--border)] bg-[var(--surface)]">
                              <PosterArt
                                title={r.title}
                                posterUrl={r.posterUrl}
                                releaseDate={r.year}
                                className="!p-0.5"
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-display text-base font-medium text-[var(--text)]">
                                {r.title}
                              </p>
                              <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                                {r.mediaType === 'tv' ? 'Series' : 'Movie'}
                                {r.year ? ` · ${r.year}` : ''}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}

                    {selected && (
                      <div className="mt-2 flex items-center gap-3 rounded-md border border-[var(--accent)]/60 bg-[var(--accent-soft)] p-3">
                        <div className="h-14 w-10 shrink-0 overflow-hidden rounded-sm border border-[var(--border)]">
                          <PosterArt title={selected.title} posterUrl={selected.posterUrl} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-display text-base font-medium text-[var(--text)]">
                            {selected.title}
                          </p>
                          <p className="font-mono text-[10px] text-[var(--text-muted)] tabular-nums">
                            {selected.mediaType === 'tv' ? 'Series' : 'Movie'} · {selected.year || 'TBD'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelected(null)}
                          className="text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          Change
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                    Configure <span className="font-mono text-[var(--text)]">VITE_TMDB_KEY</span> for live search. Manual entry is ready below.
                  </p>
                )}

                {!selected && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-medium text-[var(--text)]">
                        Title
                      </label>
                      <input
                        type="text"
                        required={!selected}
                        value={manualTitle}
                        onChange={(e) => setManualTitle(e.target.value)}
                        placeholder="e.g. Sentimental Value"
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[var(--text)]">
                        Year
                      </label>
                      <input
                        type="text"
                        value={manualYear}
                        onChange={(e) => setManualYear(e.target.value)}
                        placeholder="2025"
                        className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 font-mono text-sm text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3 flex gap-1.5">
                      {(['movie', 'tv'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setManualType(t)}
                          className={`h-8 rounded-md border px-3.5 text-xs font-medium transition-colors ${
                            manualType === t
                              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                              : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                          }`}
                        >
                          {t === 'movie' ? 'Movie' : 'Series'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {(duplicateMatches.catalog.length > 0 || duplicateMatches.wishlist.length > 0) && (
                  <div className="rounded-md border border-[var(--signal-warn)]/45 bg-[var(--signal-warn)]/10 p-3 text-xs">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--signal-warn)]" />
                      <div className="space-y-1">
                        <p className="font-semibold text-[var(--text)]">
                          Possible duplicate detected
                        </p>
                        {duplicateMatches.catalog.map((match) => (
                          <p key={match.id} className="text-[var(--text-muted)]">
                            In <span className="font-medium text-[var(--text)]">{match.tab}</span> (#{match.slNo} · {match.status})
                          </p>
                        ))}
                        {duplicateMatches.wishlist.map((wMatch) => (
                          <p key={wMatch.id} className="text-[var(--text-muted)]">
                            Already in <span className="font-medium text-[var(--text)]">Wishlist</span>
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Priority
                  </label>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'normal' as const, label: 'Standard' },
                        { id: 'high' as const, label: 'High Priority' },
                        { id: 'upcoming' as const, label: 'Upcoming' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPriority(opt.id)}
                        className={`h-8 rounded-md border px-2 text-xs font-medium transition-colors ${
                          priority === opt.id
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Where to Watch
                  </label>
                  <input
                    type="text"
                    value={whereToWatch}
                    onChange={(e) => setWhereToWatch(e.target.value)}
                    placeholder="Mubi, Criterion Channel, Theatres…"
                    className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-[var(--text)]">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Recommendation, festival note, format…"
                    className="mt-1.5 w-full resize-none rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
                  <button
                    type="button"
                    onClick={closeAddModal}
                    className="h-9 rounded-md border border-[var(--border)] px-4 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                  >
                    Save
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Move to Collection Modal */}
      <AnimatePresence>
        {movingItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMovingItem(null)}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.99 }}
              className="relative z-10 w-full max-w-sm rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl shadow-black/50"
            >
              <h3 className="font-display text-2xl font-medium text-[var(--text)]">
                {moveMarkWatched ? 'Log & Place' : 'Move to Collection'}
              </h3>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Select a collection for{' '}
                <span className="font-semibold text-[var(--text)]">{movingItem.title}</span>.
              </p>

              <div className="mt-4 max-h-64 divide-y divide-[var(--border)] overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--bg)]">
                {listNames.map((tab) => {
                  const lc = getListConfig(tab, customLists);
                  const active = targetFranchise === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setTargetFranchise(tab)}
                      className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold'
                          : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <span>{lc.label}</span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={onOpenCreateList}
                  className="flex w-full items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-[var(--accent)] hover:bg-[var(--surface-elevated)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  New Collection
                </button>
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMovingItem(null)}
                  className="h-9 rounded-md border border-[var(--border)] px-4 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMoveToFranchise(movingItem, targetFranchise, moveMarkWatched);
                    setMovingItem(null);
                  }}
                  className="h-9 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
