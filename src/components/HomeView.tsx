import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Download,
  HardDriveDownload,
  Info,
  Library,
  ListPlus,
  Lock,
  Play,
  Plus,
  Settings2,
} from 'lucide-react';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  WatchStatus,
  WishlistItem,
} from '../types/cinephile';
import { getListConfig, HERO_FALLBACK_BACKDROP } from '../lib/constants';
import { useTmdbMeta } from '../hooks/useTmdbMeta';
import {
  computeEntryMinutes,
  formatHours,
  getEarlierUnwatched,
  isItemDownloaded,
  parseDetails,
  parseReleaseYear,
  sortByQueueOrder,
} from '../lib/parsers';
import { posterUrlFromPath } from '../lib/tmdb';
import { CarouselRow } from './CarouselRow';
import { PosterCard } from './PosterCard';
import { PosterArt } from './PosterArt';

interface HomeViewProps {
  items: CatalogItem[];
  wishlist: WishlistItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  onSelectItem: (item: CatalogItem) => void;
  onQuickStatus: (item: CatalogItem, status: WatchStatus) => void;
  onQuickDownload: (item: CatalogItem) => void;
  onIncrementEpisode: (item: CatalogItem) => void;
  onOpenFranchise: (franchise: FranchiseId) => void;
  onOpenToWatch: () => void;
  onOpenCreateList: () => void;
  onOpenManageLists: () => void;
  onOpenAll: () => void;
  onOpenOffline: () => void;
  onOpenWishlist: () => void;
  onOpenAddWishlist: () => void;
}

export function HomeView({
  items,
  wishlist,
  listNames,
  customLists,
  onSelectItem,
  onQuickStatus,
  onQuickDownload,
  onIncrementEpisode,
  onOpenFranchise,
  onOpenToWatch,
  onOpenCreateList,
  onOpenManageLists,
  onOpenAll,
  onOpenOffline,
  onOpenWishlist,
  onOpenAddWishlist,
}: HomeViewProps) {
  const watchingItems = sortByQueueOrder(items.filter((i) => i.status === 'Watching'));
  const toWatchItems = sortByQueueOrder(items.filter((i) => i.status === 'To-Watch'));

  const upNextItems: CatalogItem[] = listNames
    .map((tab) => {
      const tabItems = items
        .filter((i) => i.tab === tab)
        .sort((a, b) => a.watchOrder - b.watchOrder);
      return tabItems.find((i) => i.status === 'Unwatched') || null;
    })
    .filter((i): i is CatalogItem => i !== null);

  const recentlyWatched = items
    .filter((i) => i.status === 'Watched')
    .sort((a, b) => {
      if (a.dateWatched && b.dateWatched) return b.dateWatched.localeCompare(a.dateWatched);
      if (a.dateWatched) return -1;
      if (b.dateWatched) return 1;
      return b.sheetRow - a.sheetRow;
    })
    .slice(0, 12);

  // Hero precedence: #1 Watching -> #1 To-Watch -> first Up Next (Unwatched)
  const heroItem = watchingItems[0] || toWatchItems[0] || upNextItems[0] || items[0] || null;
  const heroTmdb = useTmdbMeta(heroItem);

  const heroConfig = heroItem ? getListConfig(heroItem.tab, customLists) : null;
  const heroBackdrop =
    heroTmdb?.backdropUrl || heroConfig?.backdrop || HERO_FALLBACK_BACKDROP;
  const heroYear = heroItem ? parseReleaseYear(heroItem.releaseDate).displayYear : '';
  const heroParsedDetails = heroItem ? parseDetails(heroItem.details, heroItem.format) : null;
  const heroDownloaded = heroItem ? isItemDownloaded(heroItem) : false;
  const heroCanIncEp = Boolean(
    heroItem &&
      heroItem.status === 'Watching' &&
      heroItem.format === 'Series' &&
      heroParsedDetails &&
      heroParsedDetails.episodeCount > 0
  );

  const fallbackOverview = heroItem
    ? heroItem.notes ||
      `Featured in ${heroConfig?.label || heroItem.tab}${heroItem.era && heroItem.era !== 'General' ? ` — ${heroItem.era}` : ''}. Entry #${heroItem.slNo} in your personal watch order.`
    : 'A quiet private screening room organized across all your film and series collections.';

  const heroOverviewText = heroTmdb?.overview || fallbackOverview;
  const [overviewExpanded, setOverviewExpanded] = useState(false);
  const [isOverviewTruncated, setIsOverviewTruncated] = useState(false);
  const overviewRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    setOverviewExpanded(false);
  }, [heroItem?.id]);

  useEffect(() => {
    const el = overviewRef.current;
    if (!el || overviewExpanded) return;

    const measure = () => {
      setIsOverviewTruncated(el.scrollHeight > el.clientHeight + 1);
    };

    measure();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    observer?.observe(el);
    window.addEventListener('resize', measure);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [heroOverviewText, heroItem?.id, overviewExpanded]);

  return (
    <div className="space-y-14 sm:space-y-20">
      {/* Full-Bleed Midnight Screening Room Hero */}
      {heroItem && heroConfig && (
        <section className="relative overflow-hidden border-b border-[var(--border)] bg-[#0E1117]">
          {/* Widescreen theatrical backdrop */}
          <div className="absolute inset-0">
            <motion.img
              key={heroBackdrop}
              src={heroBackdrop}
              alt={`${heroItem.title} still`}
              referrerPolicy="no-referrer"
              initial={{ opacity: 0.4, scale: 1.03 }}
              animate={{ opacity: 0.62, scale: 1 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full object-cover object-center"
            />
            {/* Measured multi-stop cinema scrim ensuring high contrast across all frames */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(14,17,23,0.96) 0%, rgba(14,17,23,0.78) 46%, rgba(14,17,23,0.28) 100%), linear-gradient(180deg, rgba(14,17,23,0.4) 0%, rgba(14,17,23,0.12) 45%, #0E1117 100%)',
              }}
            />
          </div>

          <div className="relative z-10 mx-auto flex min-h-[460px] max-w-[1440px] items-end justify-between gap-10 px-5 pt-24 pb-12 sm:min-h-[520px] sm:px-8 sm:pt-28 sm:pb-16 lg:px-12">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl"
            >
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#E29E48]">
                {heroItem.status === 'Watching'
                  ? 'Now Screening'
                  : heroItem.status === 'To-Watch'
                    ? 'Up Next · Queue #01'
                    : `Next in ${heroConfig.shortLabel}`}
              </p>

              <h1 className="mt-3 font-display text-[clamp(2.5rem,5.4vw,4.5rem)] font-medium leading-[0.98] tracking-[-0.02em] text-[#EEE9DF]">
                {heroItem.title}
              </h1>

              {/* Clean unboxed inline metadata */}
              <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-xs text-[#EEE9DF]/75 tabular-nums">
                <span>{heroConfig.shortLabel}</span>
                <span aria-hidden="true" className="text-[#EEE9DF]/35">·</span>
                <span>{heroYear || 'TBD'}</span>
                {heroItem.duration && heroItem.duration !== 'TBD' && (
                  <>
                    <span aria-hidden="true" className="text-[#EEE9DF]/35">·</span>
                    <span>{heroItem.duration}</span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#EEE9DF]/35">·</span>
                <span>{heroItem.format}</span>
                <span aria-hidden="true" className="text-[#EEE9DF]/35">·</span>
                <span>#{String(heroItem.slNo).padStart(2, '0')}</span>
              </div>

              <div className="mt-4 max-w-xl">
                <p
                  ref={overviewRef}
                  className={`text-[15px] leading-relaxed text-[#EEE9DF]/78 ${
                    overviewExpanded ? '' : 'line-clamp-3'
                  }`}
                >
                  {heroOverviewText}
                </p>
                {(isOverviewTruncated || overviewExpanded) && (
                  <button
                    type="button"
                    aria-expanded={overviewExpanded}
                    onClick={() => setOverviewExpanded((v) => !v)}
                    className="mt-1.5 inline-flex items-center rounded-sm text-xs font-medium text-[#E29E48] transition-opacity hover:opacity-80 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E29E48]"
                  >
                    {overviewExpanded ? 'Show less' : 'See more'}
                  </button>
                )}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {heroItem.status === 'To-Watch' &&
                  (heroDownloaded ? (
                    <button
                      type="button"
                      onClick={() => onQuickStatus(heroItem, 'Watching')}
                      className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E29E48] px-6 text-sm font-semibold text-[#0E1117] transition-opacity hover:opacity-90 whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Start Watching
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onQuickDownload(heroItem)}
                        className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E29E48] px-6 text-sm font-semibold text-[#0E1117] transition-opacity hover:opacity-90 whitespace-nowrap"
                      >
                        <Download className="h-4 w-4" />
                        Mark Downloaded
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickStatus(heroItem, 'Watching')}
                        title="Download required before starting to watch"
                        className="inline-flex h-11 items-center gap-2 rounded-md border border-[#E29E48]/45 bg-[#0E1117]/60 px-4 text-sm font-medium text-[#EEE9DF]/75 transition-colors hover:border-[#E29E48] hover:text-[#E29E48] whitespace-nowrap"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Start Watching
                      </button>
                    </>
                  ))}

                {heroItem.status === 'Unwatched' && (
                  <button
                    type="button"
                    onClick={() => onQuickStatus(heroItem, 'To-Watch')}
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E29E48] px-6 text-sm font-semibold text-[#0E1117] transition-opacity hover:opacity-90 whitespace-nowrap"
                  >
                    <ListPlus className="h-4 w-4" />
                    Add to Queue
                  </button>
                )}

                {heroCanIncEp && heroParsedDetails && (
                  <button
                    type="button"
                    onClick={() => onIncrementEpisode(heroItem)}
                    className="inline-flex h-11 items-center gap-2 rounded-md bg-[#E29E48] px-6 text-sm font-semibold text-[#0E1117] transition-opacity hover:opacity-90 whitespace-nowrap tabular-nums"
                  >
                    +1 Ep ({heroItem.progress || 0} →{' '}
                    {Math.min(heroParsedDetails.episodeCount, (heroItem.progress || 0) + 1)})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onQuickStatus(heroItem, 'Watched')}
                  className={
                    heroItem.status === 'Watching' && !heroCanIncEp
                      ? 'inline-flex h-11 items-center gap-2 rounded-md bg-[#E29E48] px-6 text-sm font-semibold text-[#0E1117] transition-opacity hover:opacity-90 whitespace-nowrap'
                      : 'inline-flex h-11 items-center gap-2 rounded-md border border-[#EEE9DF]/30 bg-[#0E1117]/50 backdrop-blur-sm px-5 text-sm font-medium text-[#EEE9DF] transition-colors hover:border-[#EEE9DF]/65 hover:bg-[#0E1117]/80 whitespace-nowrap'
                  }
                >
                  <Check className="h-4 w-4" />
                  Mark Watched
                </button>

                <button
                  type="button"
                  onClick={() => onSelectItem(heroItem)}
                  className="inline-flex h-11 items-center gap-1.5 rounded-md px-3 text-sm font-medium text-[#EEE9DF]/85 transition-colors hover:text-[#E29E48] whitespace-nowrap"
                >
                  <Info className="h-4 w-4" />
                  Details
                </button>
              </div>
            </motion.div>

            {/* Subtle inset 2:3 theatrical poster on desktop */}
            <motion.button
              type="button"
              onClick={() => onSelectItem(heroItem)}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              aria-label={`Open ${heroItem.title} details`}
              className="hidden lg:block h-[270px] w-[180px] shrink-0 overflow-hidden rounded-md border border-[#EEE9DF]/20 bg-[#151A24] shadow-2xl shadow-black/60 transition-transform duration-300 hover:-translate-y-1"
            >
              <PosterArt
                title={heroItem.title}
                franchise={heroItem.tab}
                customLists={customLists}
                posterUrl={heroTmdb?.posterUrl}
                releaseDate={heroItem.releaseDate}
                details={heroItem.details}
                format={heroItem.format}
              />
            </motion.button>
          </div>
        </section>
      )}

      {/* Continue Watching */}
      {watchingItems.length > 0 && (
        <CarouselRow
          title="Currently Watching"
          subtitle="Active screenings — always featured first on the screening screen."
        >
          {watchingItems.map((item) => (
            <div key={item.id} className="carousel-item w-[160px] sm:w-[190px] lg:w-[206px]">
              <PosterCard
                item={item}
                customLists={customLists}
                onSelect={onSelectItem}
                onQuickStatus={onQuickStatus}
                onQuickDownload={onQuickDownload}
                onIncrementEpisode={onIncrementEpisode}
                skippedCount={getEarlierUnwatched(item, items).length}
                showProgressBar
                showFranchiseLabel
              />
            </div>
          ))}
        </CarouselRow>
      )}

      {/* To-Watch Queue */}
      <CarouselRow
        title="To-Watch Queue"
        subtitle="Ranked cross-collection lineup waiting for its turn in the dark."
        action={
          <button
            type="button"
            onClick={onOpenToWatch}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)] whitespace-nowrap"
          >
            Manage Queue
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        }
      >
        {toWatchItems.length > 0 ? (
          toWatchItems.map((item, idx) => (
            <div key={item.id} className="carousel-item w-[160px] sm:w-[190px] lg:w-[206px]">
              <PosterCard
                item={item}
                customLists={customLists}
                onSelect={onSelectItem}
                onQuickStatus={onQuickStatus}
                onQuickDownload={onQuickDownload}
                queueRank={idx + 1}
                skippedCount={getEarlierUnwatched(item, items).length}
                showFranchiseLabel
              />
            </div>
          ))
        ) : (
          <div className="px-1 text-sm text-[var(--text-muted)]">
            Your queue is empty — move any unwatched title to To-Watch before starting it.
          </div>
        )}
      </CarouselRow>

      {/* Atmospheric Widescreen Collections Shelf */}
      <section className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-3">
          <div>
            <h2 className="font-display text-2xl sm:text-[1.85rem] font-medium leading-tight tracking-[-0.015em] text-[var(--text)]">
              Collections
            </h2>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {listNames.length} curated {listNames.length === 1 ? 'room' : 'rooms'} in watch order
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAll}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] whitespace-nowrap"
            >
              <Library className="h-3.5 w-3.5" />
              All Titles
            </button>
            <button
              type="button"
              onClick={onOpenOffline}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] whitespace-nowrap"
            >
              <HardDriveDownload className="h-3.5 w-3.5" />
              Offline
            </button>
            <button
              type="button"
              onClick={onOpenManageLists}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] whitespace-nowrap"
            >
              <Settings2 className="h-3.5 w-3.5" />
              Manage
            </button>
            <button
              type="button"
              onClick={onOpenCreateList}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              New Collection
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {listNames.map((id, idx) => {
            const config = getListConfig(id, customLists);
            const tabItems = items.filter((i) => i.tab === id);
            const total = tabItems.length;
            const watched = tabItems.filter((i) => i.status === 'Watched').length;
            const remainingMins = tabItems
              .filter((i) => i.status !== 'Watched')
              .reduce((acc, item) => acc + (computeEntryMinutes(item) || 0), 0);
            const pct = total > 0 ? Math.round((watched / total) * 100) : 0;

            return (
              <motion.button
                key={id}
                type="button"
                onClick={() => onOpenFranchise(id)}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: Math.min(idx * 0.04, 0.22), duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="group relative flex aspect-[16/10] flex-col justify-between overflow-hidden rounded-lg border border-[var(--border)] bg-[#151A24] p-5 text-left transition-all duration-200 hover:border-[var(--accent)]/60"
              >
                <img
                  src={config.backdrop}
                  alt={config.label}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-cover opacity-55 transition-all duration-500 group-hover:scale-[1.04] group-hover:opacity-70"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-t from-[#0E1117]/95 via-[#0E1117]/55 to-[#0E1117]/25"
                />

                <div className="relative z-10 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em] text-[#EEE9DF]/70 tabular-nums">
                  <span>{String(idx + 1).padStart(2, '0')}</span>
                  <span>{pct}%</span>
                </div>

                <div className="relative z-10">
                  <div className="flex items-end justify-between gap-2">
                    <h3 className="font-display text-2xl font-medium leading-tight tracking-[-0.01em] text-[#EEE9DF] transition-colors group-hover:text-[#E29E48]">
                      {config.wordmark}
                    </h3>
                    <ArrowRight className="mb-1 h-4 w-4 shrink-0 text-[#EEE9DF]/60 transition-transform group-hover:translate-x-0.5 group-hover:text-[#E29E48]" />
                  </div>
                  <p className="mt-1 text-xs text-[#EEE9DF]/70 line-clamp-1">
                    {config.tagline}
                  </p>

                  <div className="mt-3.5 h-[2px] w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full bg-[#E29E48] transition-all duration-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-[#EEE9DF]/65 tabular-nums">
                    <span>{watched} of {total} watched</span>
                    <span>{total === 0 ? 'Empty' : `${formatHours(remainingMins)} left`}</span>
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* Up Next */}
      {upNextItems.length > 0 && (
        <CarouselRow
          title="Next in Sequence"
          subtitle="First unwatched title waiting in each collection."
        >
          {upNextItems.map((item) => (
            <div key={item.id} className="carousel-item w-[160px] sm:w-[190px] lg:w-[206px]">
              <PosterCard
                item={item}
                customLists={customLists}
                onSelect={onSelectItem}
                onQuickStatus={onQuickStatus}
                onQuickDownload={onQuickDownload}
                showFranchiseLabel
              />
            </div>
          ))}
        </CarouselRow>
      )}

      {/* Recent Screenings */}
      {recentlyWatched.length > 0 && (
        <CarouselRow
          title="Recent Screenings"
          subtitle="Latest films and series logged as watched."
        >
          {recentlyWatched.map((item) => (
            <div key={item.id} className="carousel-item w-[160px] sm:w-[190px] lg:w-[206px]">
              <PosterCard
                item={item}
                customLists={customLists}
                onSelect={onSelectItem}
                onQuickStatus={onQuickStatus}
                onQuickDownload={onQuickDownload}
                showFranchiseLabel
              />
            </div>
          ))}
        </CarouselRow>
      )}

      {/* Wishlist */}
      <CarouselRow
        title="Wishlist"
        subtitle="Saved titles awaiting placement into a collection."
        action={
          <button
            type="button"
            onClick={wishlist.length > 0 ? onOpenWishlist : onOpenAddWishlist}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--accent)] whitespace-nowrap"
          >
            {wishlist.length > 0 ? (
              <>
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                Add Title
              </>
            )}
          </button>
        }
      >
        {wishlist.length > 0 ? (
          wishlist.map((w) => (
            <button
              key={w.id}
              type="button"
              onClick={onOpenWishlist}
              className="carousel-item group flex w-[160px] sm:w-[190px] lg:w-[206px] flex-col text-left"
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md border border-[var(--border)] bg-[var(--surface)] transition-all duration-200 group-hover:border-[var(--border-strong)] group-hover:-translate-y-0.5">
                <PosterArt
                  title={w.title}
                  customLists={customLists}
                  label="Wishlist"
                  posterUrl={posterUrlFromPath(w.posterPath, 'w500')}
                  releaseDate={w.year}
                  format={w.mediaType === 'tv' ? 'Series' : 'Movie'}
                  imgClassName="transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <div className="mt-2.5 min-w-0 w-full px-0.5">
                <p className="truncate text-[13px] font-semibold leading-snug text-[var(--text)] transition-colors group-hover:text-[var(--accent)]">
                  {w.title}
                </p>
                <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
                  {w.year || 'TBD'}
                  {w.whereToWatch ? ` · ${w.whereToWatch}` : ''}
                </p>
              </div>
            </button>
          ))
        ) : (
          <div className="px-1 text-sm text-[var(--text-muted)]">
            Nothing saved yet — add an upcoming release or recommendation.
          </div>
        )}
      </CarouselRow>
    </div>
  );
}
