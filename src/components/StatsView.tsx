import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CalendarDays,
  Download,
  HardDriveDownload,
  History,
  Pencil,
  Repeat2,
  Star,
  Target,
  Upload,
} from 'lucide-react';
import { CatalogItem, CustomListMeta } from '../types/cinephile';
import { getListConfig } from '../lib/constants';
import {
  computeEntryMinutes,
  computeStreak,
  formatHours,
  formatRating,
  formatShortDate,
  isItemDownloaded,
  parseReleaseYear,
  parseRewatches,
} from '../lib/parsers';
import { AnimatedCounter } from './AnimatedCounter';

interface StatsViewProps {
  items: CatalogItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  yearlyGoal: number;
  onChangeYearlyGoal: (n: number) => void;
  onSelectItem: (item: CatalogItem) => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  onRestoreBackup?: (file: File) => void;
  onOpenOffline: () => void;
}

const SCREENING_CHART_PALETTE = [
  '#E29E48', // Tungsten amber
  '#6BA7D6', // Moonlight blue
  '#5FB38A', // Exit sage
  '#DF665D', // Darkroom ruby
  '#A48CC4', // Velvet plum
  '#9BA4B5', // Silver nitrate
  '#C97F52', // Warm copper
  '#5C687A', // Slate shadow
];

interface DiaryEntry {
  key: string;
  date: string;
  isRewatch: boolean;
  item: CatalogItem;
}

export function StatsView({
  items,
  listNames,
  customLists,
  yearlyGoal,
  onChangeYearlyGoal,
  onSelectItem,
  onExportJson,
  onExportCsv,
  onRestoreBackup,
  onOpenOffline,
}: StatsViewProps) {
  const [downloading, setDownloading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'diary'>('overview');
  const [yearFilter, setYearFilter] = useState<string>('All');
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalDraft, setGoalDraft] = useState(String(yearlyGoal));
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const currentYear = String(new Date().getFullYear());

  const availableYears = useMemo(() => {
    const years = new Set<string>([currentYear]);
    items.forEach((item) => {
      if (item.dateWatched && /^\d{4}/.test(item.dateWatched)) {
        years.add(item.dateWatched.slice(0, 4));
      }
      parseRewatches(item.rewatches).forEach((d) => {
        if (/^\d{4}/.test(d)) years.add(d.slice(0, 4));
      });
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [items, currentYear]);

  const offlineCount = useMemo(
    () => items.filter((i) => isItemDownloaded(i)).length,
    [items]
  );

  const diaryEntries = useMemo<DiaryEntry[]>(() => {
    const entries: DiaryEntry[] = [];
    items.forEach((item) => {
      if (item.status === 'Watched' && item.dateWatched && /^\d{4}-\d{2}-\d{2}$/.test(item.dateWatched)) {
        if (yearFilter === 'All' || item.dateWatched.startsWith(yearFilter)) {
          entries.push({
            key: `watch-${item.id}-${item.dateWatched}`,
            date: item.dateWatched,
            isRewatch: false,
            item,
          });
        }
      }
      parseRewatches(item.rewatches).forEach((rwDate, idx) => {
        if (yearFilter === 'All' || rwDate.startsWith(yearFilter)) {
          entries.push({
            key: `rewatch-${item.id}-${rwDate}-${idx}`,
            date: rwDate,
            isRewatch: true,
            item,
          });
        }
      });
    });
    return entries.sort((a, b) => b.date.localeCompare(a.date));
  }, [items, yearFilter]);

  const diaryByMonth = useMemo(() => {
    const groups = new Map<string, { label: string; entries: DiaryEntry[] }>();
    diaryEntries.forEach((entry) => {
      const monthKey = entry.date.slice(0, 7);
      const d = new Date(`${monthKey}-01T00:00:00`);
      const label = isNaN(d.getTime())
        ? monthKey
        : d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const existing = groups.get(monthKey);
      if (existing) {
        existing.entries.push(entry);
      } else {
        groups.set(monthKey, { label, entries: [entry] });
      }
    });
    return Array.from(groups.entries());
  }, [diaryEntries]);

  const currentYearWatchedCount = useMemo(() => {
    let count = 0;
    items.forEach((item) => {
      if (item.status === 'Watched' && item.dateWatched?.startsWith(currentYear)) {
        count += 1;
      }
      parseRewatches(item.rewatches).forEach((d) => {
        if (d.startsWith(currentYear)) count += 1;
      });
    });
    return count;
  }, [items, currentYear]);

  const stats = useMemo(() => {
    const watched = items.filter((i) => {
      if (i.status !== 'Watched') return false;
      if (yearFilter === 'All') return true;
      return Boolean(i.dateWatched && i.dateWatched.startsWith(yearFilter));
    });
    const watching = items.filter((i) => i.status === 'Watching');

    let watchedMinutes = 0;
    let skippedTbdCount = 0;

    watched.forEach((item) => {
      const mins = computeEntryMinutes(item);
      if (mins === null) {
        skippedTbdCount++;
        return;
      }
      watchedMinutes += mins;
    });

    const watchedHours = Math.round((watchedMinutes / 60) * 10) / 10;
    const avgRatingList = watched.filter((i) => i.rating > 0);
    const avgRating =
      avgRatingList.length > 0
        ? Math.round(
            (avgRatingList.reduce((acc, i) => acc + i.rating, 0) / avgRatingList.length) * 10
          ) / 10
        : 0;

    const streak = computeStreak(items.filter((i) => i.status === 'Watched'));

    const byFranchise = listNames
      .map((id, idx) => {
        const cfg = getListConfig(id, customLists);
        const subset = watched.filter((i) => i.tab === id);
        const totalInList = items.filter((i) => i.tab === id).length;
        const allWatchedInList = items.filter((i) => i.tab === id && i.status === 'Watched').length;
        const mins = subset.reduce((acc, i) => acc + (computeEntryMinutes(i) || 0), 0);
        const rated = subset.filter((i) => i.rating > 0);
        const listAvgRating =
          rated.length > 0
            ? Math.round((rated.reduce((sum, i) => sum + i.rating, 0) / rated.length) * 10) / 10
            : 0;
        return {
          id,
          name: cfg.shortLabel,
          value: subset.length,
          totalInList,
          pctDone: totalInList > 0 ? Math.round((allWatchedInList / totalInList) * 100) : 0,
          avgRating: listAvgRating,
          hours: Math.round((mins / 60) * 10) / 10,
          color: SCREENING_CHART_PALETTE[idx % SCREENING_CHART_PALETTE.length],
        };
      });

    const pieFranchise = byFranchise.filter((entry) => entry.value > 0);

    const decadeMap = new Map<number, number>();
    watched.forEach((item) => {
      const { decade } = parseReleaseYear(item.releaseDate);
      if (decade !== null) {
        decadeMap.set(decade, (decadeMap.get(decade) || 0) + 1);
      }
    });
    const byDecade = Array.from(decadeMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([decade, count]) => ({
        decade: `${decade}s`,
        count,
      }));

    const months: { key: string; label: string; year: number; count: number; minutes: number }[] = [];
    if (yearFilter === 'All') {
      const now = new Date();
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        months.push({
          key,
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          year: d.getFullYear(),
          count: 0,
          minutes: 0,
        });
      }
    } else {
      const yrNum = parseInt(yearFilter, 10);
      for (let m = 0; m < 12; m++) {
        const d = new Date(yrNum, m, 1);
        const key = `${yrNum}-${String(m + 1).padStart(2, '0')}`;
        months.push({
          key,
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          year: yrNum,
          count: 0,
          minutes: 0,
        });
      }
    }

    const monthLookup = new Map(months.map((m) => [m.key, m]));
    watched.forEach((item) => {
      if (item.dateWatched && item.dateWatched.length >= 7) {
        const bucket = monthLookup.get(item.dateWatched.slice(0, 7));
        if (bucket) {
          bucket.count += 1;
          bucket.minutes += computeEntryMinutes(item) || 0;
        }
      }
    });
    const maxMonthCount = Math.max(1, ...months.map((m) => m.count));

    const topFranchise =
      [...pieFranchise].sort((a, b) => b.value - a.value)[0] || {
        name: 'Cinephile',
        value: 0,
        hours: 0,
        color: '#E29E48',
      };

    return {
      totalItems: items.length,
      watchedCount: watched.length,
      watchingCount: watching.length,
      watchedHours,
      watchedMinutes,
      skippedTbdCount,
      avgRating,
      streak,
      byFranchise,
      pieFranchise,
      byDecade,
      months,
      maxMonthCount,
      topFranchise,
    };
  }, [items, listNames, customLists, yearFilter]);

  const onThisWeekItems = useMemo(() => {
    const now = new Date();
    const curYear = now.getFullYear();
    const dayOfYear = (m: number, d: number) =>
      Math.round((Date.UTC(2024, m - 1, d) - Date.UTC(2024, 0, 1)) / 86400000);
    const todayDay = dayOfYear(now.getMonth() + 1, now.getDate());

    const matches: Array<{
      item: CatalogItem;
      date: string;
      year: number;
      isRewatch: boolean;
      dayDiff: number;
    }> = [];

    items.forEach((item) => {
      const candidates: Array<{ date: string; isRewatch: boolean }> = [];
      if (item.status === 'Watched' && item.dateWatched) {
        candidates.push({ date: item.dateWatched, isRewatch: false });
      }
      parseRewatches(item.rewatches).forEach((d) => {
        candidates.push({ date: d, isRewatch: true });
      });

      candidates.forEach(({ date, isRewatch }) => {
        const m = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return;
        const yr = parseInt(m[1], 10);
        const mo = parseInt(m[2], 10);
        const da = parseInt(m[3], 10);
        if (yr >= curYear) return;
        const dNum = dayOfYear(mo, da);
        const rawDiff = Math.abs(todayDay - dNum);
        const circDiff = Math.min(rawDiff, 366 - rawDiff);
        if (circDiff <= 3) {
          matches.push({ item, date, year: yr, isRewatch, dayDiff: circDiff });
        }
      });
    });

    return matches
      .sort((a, b) => a.dayDiff - b.dayDiff || b.year - a.year)
      .slice(0, 6);
  }, [items]);

  const topRatedItems = useMemo(() => {
    return items
      .filter((i) => i.rating >= 4.5)
      .sort(
        (a, b) =>
          b.rating - a.rating ||
          (b.dateWatched || '').localeCompare(a.dateWatched || '')
      )
      .slice(0, 8);
  }, [items]);

  const goalPct = Math.min(100, Math.round((currentYearWatchedCount / Math.max(1, yearlyGoal)) * 100));
  const goalRemaining = Math.max(0, yearlyGoal - currentYearWatchedCount);

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(goalDraft, 10);
    if (!isNaN(num) && num > 0) {
      onChangeYearlyGoal(num);
    }
    setEditingGoal(false);
  };

  const handleDownloadCard = () => {
    setDownloading(true);
    try {
      const width = 1080;
      const height = 1350;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = '#0E1117';
      ctx.fillRect(0, 0, width, height);

      const grad = ctx.createRadialGradient(width * 0.5, 160, 20, width * 0.5, 220, 680);
      grad.addColorStop(0, 'rgba(226, 158, 72, 0.22)');
      grad.addColorStop(0.55, 'rgba(226, 158, 72, 0.05)');
      grad.addColorStop(1, 'rgba(14, 17, 23, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = 'rgba(226, 158, 72, 0.42)';
      ctx.lineWidth = 2;
      ctx.strokeRect(56, 56, width - 112, height - 112);

      const yr = yearFilter === 'All' ? currentYear : yearFilter;

      ctx.fillStyle = '#E29E48';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText('CINEPHILE · SCREENING JOURNAL', 108, 146);

      ctx.fillStyle = '#A1A9B8';
      ctx.textAlign = 'right';
      ctx.fillText(yearFilter === 'All' ? 'ALL TIME' : yr, width - 108, 146);
      ctx.textAlign = 'left';

      ctx.fillStyle = 'rgba(238, 233, 223, 0.14)';
      ctx.fillRect(108, 178, width - 216, 1.5);

      ctx.fillStyle = '#EEE9DF';
      ctx.font = '500 138px "Fraunces", Georgia, serif';
      ctx.fillText(`${stats.watchedCount}`, 108, 355);
      ctx.fillStyle = '#E29E48';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText('TITLES WATCHED', 108, 400);

      ctx.fillStyle = '#EEE9DF';
      ctx.font = '500 138px "Fraunces", Georgia, serif';
      ctx.fillText(`${Math.round(stats.watchedHours)}h`, 108, 578);
      ctx.fillStyle = '#E29E48';
      ctx.font = '500 20px "IBM Plex Mono", monospace';
      ctx.fillText('SCREENING TIME', 108, 622);

      ctx.fillStyle = 'rgba(238, 233, 223, 0.14)';
      ctx.fillRect(108, 678, width - 216, 1.5);

      ctx.fillStyle = '#A1A9B8';
      ctx.font = '400 18px "IBM Plex Mono", monospace';
      ctx.fillText('TOP COLLECTION', 108, 738);
      ctx.fillStyle = '#E29E48';
      ctx.font = 'italic 500 54px "Fraunces", Georgia, serif';
      ctx.fillText(stats.topFranchise.name, 108, 804);

      ctx.fillStyle = '#A1A9B8';
      ctx.font = '400 18px "IBM Plex Mono", monospace';
      ctx.fillText('LONGEST STREAK', 580, 738);
      ctx.fillStyle = '#EEE9DF';
      ctx.font = '500 54px "Fraunces", Georgia, serif';
      ctx.fillText(`${stats.streak.longest} days`, 580, 804);

      let barY = 916;
      const maxCount = Math.max(1, ...stats.pieFranchise.map((f) => f.value));
      stats.pieFranchise.slice(0, 5).forEach((f) => {
        ctx.fillStyle = '#EEE9DF';
        ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(f.name, 108, barY);

        ctx.fillStyle = '#A1A9B8';
        ctx.font = '400 19px "IBM Plex Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillText(`${f.value} · ${formatHours(f.hours * 60)}`, width - 108, barY);
        ctx.textAlign = 'left';

        ctx.fillStyle = 'rgba(238, 233, 223, 0.12)';
        ctx.fillRect(108, barY + 14, width - 216, 6);
        ctx.fillStyle = f.color;
        ctx.fillRect(108, barY + 14, ((width - 216) * f.value) / maxCount, 6);
        barY += 62;
      });

      ctx.fillStyle = 'rgba(238, 233, 223, 0.14)';
      ctx.fillRect(108, height - 134, width - 216, 1.5);
      ctx.fillStyle = '#717B8D';
      ctx.font = '400 18px "IBM Plex Mono", monospace';
      ctx.fillText(
        `AVG RATING ${stats.avgRating || '—'}/5  ·  ${stats.totalItems} CATALOGUED`,
        108,
        height - 96
      );

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `cinephile-screening-journal-${yr}.png`;
      link.href = url;
      link.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-5 pt-10 sm:px-8 sm:pt-14 lg:px-12">
      <div className="mb-8 flex flex-col gap-6 border-b border-[var(--border)] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
            {yearFilter === 'All' ? 'Lifetime Archive' : `Year in Film · ${yearFilter}`}
          </p>
          <h1 className="mt-2 font-display text-[clamp(2.5rem,5vw,3.75rem)] font-medium leading-[1.0] tracking-[-0.02em] text-[var(--text)]">
            Screening Journal
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-[var(--text-muted)]">
            Every screening, rewatch, runtime, and release decade compiled from your viewing history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`rounded-sm px-3 py-1.5 transition-colors ${
                activeTab === 'overview'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('diary')}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 transition-colors ${
                activeTab === 'diary'
                  ? 'bg-[var(--accent)] text-[var(--accent-contrast)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <CalendarDays className="h-3.5 w-3.5" />
              Diary ({diaryEntries.length})
            </button>
          </div>

          <select
            aria-label="Filter journal by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 font-mono text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none tabular-nums"
          >
            <option value="All">All Time</option>
            {availableYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDownloadCard}
            disabled={downloading}
            className="inline-flex h-9 items-center gap-2 rounded-md bg-[var(--accent)] px-4 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            {downloading ? 'Rendering…' : 'Summary PNG'}
          </button>
        </div>
      </div>

      {activeTab === 'diary' ? (
        <div className="space-y-8">
          {diaryByMonth.length === 0 ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-12 text-center">
              <p className="font-display text-2xl font-medium text-[var(--text)]">
                No dated screenings {yearFilter === 'All' ? 'yet' : `in ${yearFilter}`}
              </p>
              <p className="mt-2 text-sm text-[var(--text-muted)]">
                Log a watch date or rewatch on any title to build your chronological screening diary.
              </p>
            </div>
          ) : (
            diaryByMonth.map(([monthKey, group]) => (
              <section key={monthKey}>
                <div className="mb-3 flex items-baseline justify-between border-b border-[var(--border)] pb-2">
                  <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                    {group.label}
                  </h2>
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    {group.entries.length}{' '}
                    {group.entries.length === 1 ? 'screening' : 'screenings'}
                  </span>
                </div>
                <div className="divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
                  {group.entries.map((entry) => {
                    const cfg = getListConfig(entry.item.tab, customLists);
                    const dayNum = entry.date.slice(8, 10);
                    return (
                      <button
                        key={entry.key}
                        type="button"
                        onClick={() => onSelectItem(entry.item)}
                        className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-[var(--surface-elevated)]/70"
                      >
                        <div className="w-10 shrink-0 text-center font-display text-2xl font-medium italic leading-none text-[var(--accent)] tabular-nums">
                          {dayNum}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate font-display text-lg font-medium text-[var(--text)]">
                              {entry.item.title}
                            </span>
                            {entry.isRewatch && (
                              <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-[var(--accent)]">
                                <Repeat2 className="h-2.5 w-2.5" />
                                Rewatch
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            {cfg.shortLabel} · {entry.item.format} · {formatShortDate(entry.date)}
                          </p>
                        </div>
                        {entry.item.rating > 0 && (
                          <span className="hidden sm:inline-flex items-center gap-1 font-mono text-xs text-[var(--text)] tabular-nums shrink-0">
                            <Star className="h-3.5 w-3.5 fill-[var(--accent)] text-[var(--accent)]" />
                            {formatRating(entry.item.rating)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      ) : (
        <>
          {/* Yearly Goal + Offline Quick Bar */}
          <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[var(--accent)]" />
                  <h2 className="font-display text-xl font-medium text-[var(--text)]">
                    {currentYear} Screening Goal
                  </h2>
                </div>
                {!editingGoal ? (
                  <button
                    type="button"
                    onClick={() => {
                      setGoalDraft(String(yearlyGoal));
                      setEditingGoal(true);
                    }}
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--accent)] hover:underline"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit goal ({yearlyGoal})
                  </button>
                ) : (
                  <form onSubmit={handleSaveGoal} className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={2000}
                      value={goalDraft}
                      onChange={(e) => setGoalDraft(e.target.value)}
                      className="h-8 w-20 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 font-mono text-xs text-[var(--text)] tabular-nums focus:border-[var(--accent)] focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="h-8 rounded-md bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-contrast)]"
                    >
                      Save
                    </button>
                  </form>
                )}
              </div>

              <div className="mt-4 flex items-baseline justify-between font-mono text-xs tabular-nums">
                <span className="text-[var(--text)]">
                  <span className="font-display text-3xl font-medium">{currentYearWatchedCount}</span>{' '}
                  / {yearlyGoal} screenings (incl. rewatches)
                </span>
                <span className="text-[var(--accent)] font-semibold">{goalPct}%</span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[var(--border)]">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-500"
                  style={{ width: `${goalPct}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {goalRemaining === 0
                  ? `Goal reached for ${currentYear}! Keep screening.`
                  : `${goalRemaining} more ${goalRemaining === 1 ? 'screening' : 'screenings'} to hit your ${currentYear} goal.`}
              </p>
            </section>

            <section className="flex flex-col justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <div>
                <div className="flex items-center gap-2">
                  <HardDriveDownload className="h-4 w-4 text-[var(--signal-download)]" />
                  <h2 className="font-display text-xl font-medium text-[var(--text)]">
                    Backups &amp; Offline
                  </h2>
                </div>
                <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                  {offlineCount} {offlineCount === 1 ? 'title' : 'titles'} marked downloaded for offline playback.
                </p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenOffline}
                  className="h-8 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--signal-download)] hover:text-[var(--signal-download)]"
                >
                  Open Offline
                </button>
                <button
                  type="button"
                  onClick={onExportJson}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                >
                  <Download className="h-3 w-3" />
                  JSON
                </button>
                <button
                  type="button"
                  onClick={onExportCsv}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                >
                  <Download className="h-3 w-3" />
                  CSV
                </button>
                {onRestoreBackup && (
                  <>
                    <input
                      ref={restoreInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) onRestoreBackup(f);
                        e.currentTarget.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => restoreInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-xs font-medium text-[var(--text)] hover:border-[var(--accent)]"
                    >
                      <Upload className="h-3 w-3" />
                      Restore
                    </button>
                  </>
                )}
              </div>
            </section>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 divide-x divide-y divide-[var(--border)] overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-4 lg:divide-y-0">
            {[
              { label: 'Titles Watched', value: stats.watchedCount, suffix: '', decimals: 0 },
              {
                label: 'Hours Logged',
                value: stats.watchedHours,
                suffix: 'h',
                decimals: stats.watchedHours < 100 ? 1 : 0,
              },
              { label: 'Current Streak', value: stats.streak.current, suffix: 'd', decimals: 0 },
              { label: 'Longest Streak', value: stats.streak.longest, suffix: 'd', decimals: 0 },
            ].map((metric, idx) => (
              <motion.div
                key={metric.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                className="p-6 sm:p-7"
              >
                <div className="font-display text-5xl sm:text-[3.5rem] font-medium leading-none tracking-[-0.02em] text-[var(--text)] tabular-nums">
                  <AnimatedCounter
                    value={metric.value}
                    suffix={metric.suffix}
                    decimals={metric.decimals}
                  />
                </div>
                <div className="mt-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-[var(--accent)]">
                  {metric.label}
                </div>
              </motion.div>
            ))}
          </div>

          {/* Collection Comparison Table */}
          <section className="mt-6 overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
            <div className="border-b border-[var(--border)] px-6 py-4">
              <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                Collection Comparison
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Hours logged, completion progress, and average rating across rooms
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border)] bg-[var(--bg)]/50 font-mono text-[10px] uppercase tracking-[0.08em] text-[var(--text-subtle)]">
                  <tr>
                    <th className="px-6 py-3 font-medium">Collection</th>
                    <th className="px-4 py-3 font-medium text-right">Watched</th>
                    <th className="px-4 py-3 font-medium text-right">Hours</th>
                    <th className="px-4 py-3 font-medium text-right">Avg Rating</th>
                    <th className="px-6 py-3 font-medium text-right">Completion</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {stats.byFranchise.map((row) => (
                    <tr key={row.id} className="hover:bg-[var(--surface-elevated)]/40">
                      <td className="px-6 py-3 font-medium text-[var(--text)]">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          {row.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {row.value} / {row.totalInList}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {row.hours}h
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-[var(--text)]">
                        {row.avgRating > 0 ? `${formatRating(row.avgRating)} ★` : '—'}
                      </td>
                      <td className="px-6 py-3 text-right font-mono tabular-nums">
                        <div className="inline-flex items-center gap-2">
                          <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-[var(--border)] sm:block">
                            <div
                              className="h-full bg-[var(--accent)]"
                              style={{ width: `${row.pctDone}%` }}
                            />
                          </div>
                          <span className="w-8 text-right text-[var(--accent)]">{row.pctDone}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Charts Grid */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                  By Collection
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Completed screenings distributed across your lists
                </p>
              </div>

              <div className="mt-6 flex flex-col items-center gap-6 sm:flex-row">
                <div className="h-52 w-52 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.pieFranchise}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={62}
                        outerRadius={88}
                        paddingAngle={2.5}
                        stroke="none"
                      >
                        {stats.pieFranchise.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: 'var(--surface-elevated)',
                          border: '1px solid var(--border-strong)',
                          borderRadius: '6px',
                          color: 'var(--text)',
                          fontSize: '12px',
                          fontFamily: 'var(--font-mono)',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="w-full divide-y divide-[var(--border)]">
                  {stats.pieFranchise.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm"
                          style={{ backgroundColor: entry.color }}
                        />
                        <span className="truncate font-medium text-[var(--text)]">
                          {entry.name}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums shrink-0">
                        {entry.value} · {entry.hours}h
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                  By Decade
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Release eras represented in your watched history
                </p>
              </div>

              <div className="mt-6 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.byDecade} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                    <XAxis
                      dataKey="decade"
                      tick={{ fill: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}
                      axisLine={{ stroke: 'var(--border)' }}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fill: 'var(--text-subtle)', fontSize: 10, fontFamily: 'var(--font-mono)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(226,158,72,0.08)' }}
                      contentStyle={{
                        background: 'var(--surface-elevated)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: '6px',
                        color: 'var(--text)',
                        fontSize: '12px',
                        fontFamily: 'var(--font-mono)',
                      }}
                    />
                    <Bar dataKey="count" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Monthly Heatmap + Midnight Screening Card Preview */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 lg:col-span-2">
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                    Monthly Ledger
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    {yearFilter === 'All'
                      ? 'Screenings logged over the past 12 months'
                      : `Monthly activity during ${yearFilter}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--text-subtle)]">
                  <span>Less</span>
                  {[0.18, 0.38, 0.65, 0.92].map((alpha) => (
                    <span
                      key={alpha}
                      className="h-2.5 w-2.5 rounded-sm"
                      style={{ backgroundColor: `rgba(226, 158, 72, ${alpha})` }}
                    />
                  ))}
                  <span>More</span>
                </div>
              </div>

              <div className="mt-6 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
                {stats.months.map((m) => {
                  const intensity = m.count === 0 ? 0 : Math.max(0.22, m.count / stats.maxMonthCount);
                  return (
                    <div
                      key={m.key}
                      title={`${m.label} ${m.year}: ${m.count} titles (${formatHours(m.minutes)})`}
                      className="flex flex-col justify-between rounded-md border border-[var(--border)] p-3"
                      style={{
                        backgroundColor:
                          m.count === 0
                            ? 'var(--bg)'
                            : `rgba(226, 158, 72, ${Math.min(0.92, intensity)})`,
                        color: m.count > 0 && intensity >= 0.5 ? '#0E1117' : 'var(--text)',
                      }}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] opacity-80">
                        {m.label}
                      </span>
                      <div className="mt-4 font-display text-2xl font-medium leading-none tabular-nums">
                        {m.count}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Midnight Screening Room Export Card Preview */}
            <section
              className="relative flex flex-col justify-between overflow-hidden rounded-lg border border-[#E29E48]/35 bg-[#0E1117] p-6 text-[#EEE9DF]"
              style={{
                backgroundImage:
                  'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(226, 158, 72, 0.2), transparent 72%)',
              }}
            >
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.12em]">
                <span className="text-[#E29E48]">Screening Journal</span>
                <span className="text-[#A1A9B8] tabular-nums">
                  {yearFilter === 'All' ? currentYear : yearFilter}
                </span>
              </div>

              <div className="my-6">
                <div className="font-display text-6xl font-medium leading-none tabular-nums">
                  {Math.round(stats.watchedHours)}h
                </div>
                <p className="mt-2 font-mono text-[11px] text-[#A1A9B8] tabular-nums">
                  {stats.watchedCount} watched · avg {stats.avgRating || '—'}/5
                </p>
                <div className="mt-5 border-t border-white/12 pt-4">
                  <div className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#A1A9B8]">
                    Top Collection
                  </div>
                  <div className="mt-1 font-display text-2xl font-medium italic text-[#E29E48]">
                    {stats.topFranchise.name}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDownloadCard}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-[#E29E48] text-xs font-semibold text-[#0E1117] transition-opacity hover:opacity-90"
              >
                <Download className="h-3.5 w-3.5" />
                Save Summary Card (PNG)
              </button>
            </section>
          </div>

          {/* On This Week in Film + Top-Rated Showcase */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
                <History className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                    On This Week in Film
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Screenings from this calendar window in past years
                  </p>
                </div>
              </div>

              {onThisWeekItems.length === 0 ? (
                <p className="mt-5 text-xs leading-relaxed text-[var(--text-muted)]">
                  No dated screenings recorded within three days of this week in earlier years yet.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[var(--border)]">
                  {onThisWeekItems.map((entry) => {
                    const cfg = getListConfig(entry.item.tab, customLists);
                    const yearsAgo = Number(currentYear) - entry.year;
                    return (
                      <button
                        key={`${entry.item.id}-${entry.date}-${entry.isRewatch ? 'rw' : 'w'}`}
                        type="button"
                        onClick={() => onSelectItem(entry.item)}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:text-[var(--accent)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-base font-medium text-[var(--text)]">
                            {entry.item.title}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            {cfg.shortLabel} · {formatShortDate(entry.date)}
                            {entry.isRewatch ? ' · Rewatch' : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                          {yearsAgo} {yearsAgo === 1 ? 'yr' : 'yrs'} ago
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
              <div className="flex items-center gap-2 border-b border-[var(--border)] pb-3">
                <Star className="h-4 w-4 fill-[var(--accent)] text-[var(--accent)]" />
                <div>
                  <h2 className="font-display text-2xl font-medium text-[var(--text)]">
                    Top-Rated Showcase
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                    Favorites rated 4.5★ to 5★ across your archive
                  </p>
                </div>
              </div>

              {topRatedItems.length === 0 ? (
                <p className="mt-5 text-xs leading-relaxed text-[var(--text-muted)]">
                  Rate any film or series 4.5★ or 5★ in its dossier to feature it here.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-[var(--border)]">
                  {topRatedItems.map((entry) => {
                    const cfg = getListConfig(entry.tab, customLists);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onSelectItem(entry)}
                        className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:text-[var(--accent)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-display text-base font-medium text-[var(--text)]">
                            {entry.title}
                          </p>
                          <p className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                            {cfg.shortLabel} · {entry.format}
                            {entry.dateWatched ? ` · ${formatShortDate(entry.dateWatched)}` : ''}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                          <Star className="h-3 w-3 fill-[var(--accent)] text-[var(--accent)]" />
                          {formatRating(entry.rating)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <p className="mt-6 font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
            Series runtime = episode count × average minutes per episode.
            {stats.skippedTbdCount > 0
              ? ` ${stats.skippedTbdCount} ${stats.skippedTbdCount === 1 ? 'entry' : 'entries'} with TBD duration excluded.`
              : ' All entries include a parseable duration.'}
          </p>
        </>
      )}
    </div>
  );
}
