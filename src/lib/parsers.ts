import { CatalogItem, SeasonLogEntry, TitleFormat, WatchStatus } from '../types/cinephile';

export interface ParsedDetails {
  seasonNumber: number | null;
  episodeCount: number;
  startEpisode: number | null;
  endEpisode: number | null;
  displayLabel: string;
}

/**
 * Extracts season number and episode count from flexible sheet strings such as:
 * "S2, Eps 1-23", "Season 1 · 8 eps", "Eps 1-10", "S3 (6 episodes)", "9 eps", "N/A".
 */
export function parseDetails(details: string, format?: TitleFormat): ParsedDetails {
  const raw = (details || '').trim();
  if (!raw || raw.toUpperCase() === 'N/A' || raw === '-') {
    return {
      seasonNumber: null,
      episodeCount: format === 'Series' ? 0 : 1,
      startEpisode: null,
      endEpisode: null,
      displayLabel: '',
    };
  }

  // Multi-season breakdown format: "2 Seasons · S1: 8 eps, S2: 10 eps" or "S1: 10, S2: 12"
  const perSeasonMatches = Array.from(raw.matchAll(/\bs(\d+)\s*:\s*(\d+)/gi));
  if (perSeasonMatches.length > 0) {
    const total = perSeasonMatches.reduce((sum, m) => sum + parseInt(m[2], 10), 0);
    return {
      seasonNumber: perSeasonMatches.length === 1 ? parseInt(perSeasonMatches[0][1], 10) : null,
      episodeCount: total > 0 ? total : format === 'Series' ? 0 : 1,
      startEpisode: total > 0 ? 1 : null,
      endEpisode: total > 0 ? total : null,
      displayLabel: raw.replace(/,\s*/g, ' · '),
    };
  }

  let seasonNumber: number | null = null;
  const seasonMatch = raw.match(/(?:^|\b)(?:season|s)\s*(\d+)/i);
  if (seasonMatch) {
    seasonNumber = parseInt(seasonMatch[1], 10);
  }

  let episodeCount = 0;
  let startEpisode: number | null = null;
  let endEpisode: number | null = null;

  const rangeMatch = raw.match(/(?:eps?|episodes?)\s*(\d+)\s*[-–—to]+\s*(\d+)/i);
  if (rangeMatch) {
    startEpisode = parseInt(rangeMatch[1], 10);
    endEpisode = parseInt(rangeMatch[2], 10);
    if (endEpisode >= startEpisode) {
      episodeCount = endEpisode - startEpisode + 1;
    }
  } else {
    const countMatch = raw.match(/(\d+)\s*(?:eps?|episodes?)\b/i);
    if (countMatch) {
      episodeCount = parseInt(countMatch[1], 10);
      startEpisode = 1;
      endEpisode = episodeCount;
    } else {
      const prefixCountMatch = raw.match(/(?:eps?|episodes?)\s*(\d+)/i);
      if (prefixCountMatch) {
        episodeCount = parseInt(prefixCountMatch[1], 10);
      }
    }
  }

  const displayLabel = raw.replace(/,\s*/g, ' · ').replace(/\bEps?\b/i, 'Eps');

  return {
    seasonNumber,
    episodeCount: episodeCount > 0 ? episodeCount : format === 'Series' ? 0 : 1,
    startEpisode,
    endEpisode,
    displayLabel,
  };
}

/**
 * Extracts sortable release year and decade from strings like "2012-2013", "2024", or "TBD".
 */
export function parseReleaseYear(releaseDate: string): {
  year: number | null;
  displayYear: string;
  decade: number | null;
} {
  const raw = (releaseDate || '').trim();
  if (!raw || raw.toUpperCase() === 'TBD') {
    return { year: null, displayYear: 'TBD', decade: null };
  }
  const yearMatch = raw.match(/(19|20)\d{2}/);
  if (!yearMatch) {
    return { year: null, displayYear: raw, decade: null };
  }
  const year = parseInt(yearMatch[0], 10);
  const decade = Math.floor(year / 10) * 10;
  return { year, displayYear: raw, decade };
}

/**
 * Parses durations like "148 min", "2h 12m", "~22 min/ep", "45 min/ep", or "TBD".
 * Returns total minutes for the row, or null when unparseable / TBD.
 */
export function computeEntryMinutes(item: Pick<CatalogItem, 'duration' | 'details' | 'format'>): number | null {
  const raw = (item.duration || '').trim().toLowerCase();
  if (!raw || raw === 'tbd' || raw === 'n/a' || raw === '-') {
    return null;
  }

  let unitMinutes: number | null = null;
  const isPerEpisode = /\/\s*ep|per\s*ep|episode/i.test(raw);

  const hourMinMatch = raw.match(/(\d+(?:\.\d+)?)\s*h(?:ours?|rs?)?\s*(\d+)?\s*m?/i);
  const minOnlyMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:min|mins|minute|minutes|m)\b/i);
  const bareNumberMatch = raw.match(/^~?\s*(\d+(?:\.\d+)?)\s*$/);

  if (hourMinMatch && /h/i.test(raw)) {
    const hrs = parseFloat(hourMinMatch[1]);
    const mins = hourMinMatch[2] ? parseFloat(hourMinMatch[2]) : 0;
    unitMinutes = hrs * 60 + mins;
  } else if (minOnlyMatch) {
    unitMinutes = parseFloat(minOnlyMatch[1]);
  } else if (bareNumberMatch) {
    unitMinutes = parseFloat(bareNumberMatch[1]);
  }

  if (unitMinutes === null || isNaN(unitMinutes) || unitMinutes <= 0) {
    return null;
  }

  if (item.format === 'Series' || isPerEpisode) {
    const parsed = parseDetails(item.details, item.format);
    if (parsed.episodeCount > 0) {
      return Math.round(unitMinutes * parsed.episodeCount);
    }
    return isPerEpisode ? null : Math.round(unitMinutes);
  }

  return Math.round(unitMinutes);
}

/**
 * Formats total minutes nicely as "14h" or "42.5h" or "28m".
 */
export function formatHours(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0h';
  if (totalMinutes < 60) return `${Math.round(totalMinutes)}m`;
  const hours = totalMinutes / 60;
  if (hours >= 100) return `${Math.round(hours)}h`;
  const rounded = Math.round(hours * 10) / 10;
  return `${rounded}h`;
}

/**
 * Calculates how much of an item is watched (0..1) and watched minutes.
 */
export function getProgressRatio(item: CatalogItem): number {
  if (item.status === 'Watched') return 1;
  if (item.status === 'Unwatched') return 0;
  if (item.format === 'Series') {
    const parsed = parseDetails(item.details, item.format);
    if (parsed.episodeCount > 0) {
      return Math.min(1, Math.max(0, item.progress / parsed.episodeCount));
    }
  }
  return 0.25;
}

export function normalizeFormat(value: string): TitleFormat {
  const lower = (value || '').trim().toLowerCase();
  if (lower.includes('series') || lower.includes('tv') || lower.includes('show') || lower.includes('drama')) {
    return 'Series';
  }
  if (lower.includes('short')) return 'Short';
  if (lower.includes('special')) return 'Special';
  return 'Movie';
}

export function normalizeStatus(value: string): WatchStatus {
  const lower = (value || '').trim().toLowerCase().replace(/[\s_]+/g, '-');
  if (lower === 'watched' || lower === 'done' || lower === 'completed') return 'Watched';
  if (lower === 'watching' || lower === 'in-progress') return 'Watching';
  if (
    lower === 'to-watch' ||
    lower === 'towatch' ||
    lower === 'to-do' ||
    lower === 'todo' ||
    lower === 'queue' ||
    lower === 'queued' ||
    lower === 'up-next'
  ) {
    return 'To-Watch';
  }
  return 'Unwatched';
}

/**
 * Sorts items by local queue precedence (positive queueOrder ascending).
 * Unranked items fall after ranked ones, ordered by watchOrder then title.
 */
export function sortByQueueOrder(items: CatalogItem[]): CatalogItem[] {
  return [...items].sort((a, b) => {
    const qa = a.queueOrder && a.queueOrder > 0 ? a.queueOrder : Number.MAX_SAFE_INTEGER;
    const qb = b.queueOrder && b.queueOrder > 0 ? b.queueOrder : Number.MAX_SAFE_INTEGER;
    if (qa !== qb) return qa - qb;
    if (a.watchOrder !== b.watchOrder) return a.watchOrder - b.watchOrder;
    return a.title.localeCompare(b.title);
  });
}

/**
 * Returns earlier entries in the same list (strictly lower watchOrder) that are not yet Watched.
 */
export function getEarlierUnwatched(item: CatalogItem, allItems: CatalogItem[]): CatalogItem[] {
  return allItems
    .filter(
      (other) =>
        other.id !== item.id &&
        other.tab === item.tab &&
        other.watchOrder < item.watchOrder &&
        other.status !== 'Watched'
    )
    .sort((a, b) => a.watchOrder - b.watchOrder);
}

export function getDominantHueColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const palettes = ['#E07A5F', '#D96459', '#C8923A', '#3B7DD8', '#C9424B', '#E06478', '#B88933'];
  return palettes[Math.abs(hash) % palettes.length];
}

export function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatWatchSpan(startIso?: string, endIso?: string): string {
  if (!startIso || !endIso) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso) || !/^\d{4}-\d{2}-\d{2}$/.test(endIso)) return '';
  const start = new Date(`${startIso}T00:00:00`).getTime();
  const end = new Date(`${endIso}T00:00:00`).getTime();
  const diffDays = Math.round((end - start) / 86400000);
  if (diffDays < 0) return '';
  if (diffDays === 0) return 'Same day';
  if (diffDays === 1) return '2 days';
  const totalDays = diffDays + 1;
  if (totalDays < 30) return `${totalDays} days`;
  const months = Math.floor(totalDays / 30);
  const remDays = totalDays % 30;
  if (months < 12) {
    return remDays > 0
      ? `${months} mo${months > 1 ? 's' : ''} ${remDays}d`
      : `${months} month${months > 1 ? 's' : ''}`;
  }
  const years = Math.floor(totalDays / 365);
  const remMonths = Math.floor((totalDays % 365) / 30);
  return remMonths > 0
    ? `${years} yr${years > 1 ? 's' : ''} ${remMonths} mo`
    : `${years} year${years > 1 ? 's' : ''}`;
}

/**
 * Computes consecutive active watching streak in days based on dateWatched values.
 */
export function computeStreak(items: CatalogItem[]): { current: number; longest: number } {
  const dates = Array.from(
    new Set(
      items
        .map((i) => i.dateWatched)
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    )
  ).sort();

  if (dates.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    const prev = new Date(`${dates[i - 1]}T00:00:00`).getTime();
    const curr = new Date(`${dates[i]}T00:00:00`).getTime();
    const diffDays = Math.round((curr - prev) / 86400000);
    if (diffDays === 1) {
      run++;
      if (run > longest) longest = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  const today = new Date(`${todayIso()}T00:00:00`).getTime();
  const latest = new Date(`${dates[dates.length - 1]}T00:00:00`).getTime();
  const gap = Math.round((today - latest) / 86400000);
  const current = gap <= 2 ? run : 0;

  return { current, longest };
}

export interface SeasonSpec {
  season: number;
  episodes: number;
}

/**
 * Extracts structured season + episode counts from Details.
 * Supports:
 * - "2 Seasons · S1: 8, S2: 10" -> [{season: 1, episodes: 8}, {season: 2, episodes: 10}]
 * - "S2, Eps 1-6" -> [{season: 2, episodes: 6}]
 * - "8 eps" -> [{season: 1, episodes: 8}]
 */
export function getSeasonBreakdown(details: string, format?: TitleFormat): SeasonSpec[] {
  if (format !== 'Series') return [];
  const raw = (details || '').trim();
  if (!raw || raw.toUpperCase() === 'N/A' || raw === '-') return [];

  const multiMatches = Array.from(raw.matchAll(/\bs(\d+)\s*:\s*(\d+)/gi));
  if (multiMatches.length > 0) {
    return multiMatches
      .map((m) => ({ season: parseInt(m[1], 10), episodes: parseInt(m[2], 10) }))
      .filter((s) => s.season > 0 && s.episodes > 0);
  }

  const parsed = parseDetails(raw, format);
  if (parsed.episodeCount > 0) {
    return [{ season: parsed.seasonNumber || 1, episodes: parsed.episodeCount }];
  }
  return [];
}

function compressRanges(nums: number[]): string {
  const sorted = Array.from(new Set(nums)).sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  const ranges: string[] = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}-${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}-${end}`);
  return ranges.join(', ');
}

export interface ParsedDownloadState {
  state: 'none' | 'partial' | 'all';
  bySeason: Record<number, number[]>;
  totalDownloaded: number;
  totalEpisodes: number;
  label: string;
}

export function parseDownloaded(
  rawValue: string | undefined,
  format: TitleFormat,
  details: string
): ParsedDownloadState {
  const raw = (rawValue || '').trim();
  const seasons = getSeasonBreakdown(details, format);
  const totalEpisodes = seasons.reduce((acc, s) => acc + s.episodes, 0);

  if (!raw) {
    return {
      state: 'none',
      bySeason: {},
      totalDownloaded: 0,
      totalEpisodes,
      label: 'Not downloaded',
    };
  }

  const lower = raw.toLowerCase();
  const isAllKeyword =
    lower === 'all' || lower === 'yes' || lower === 'true' || lower === 'downloaded' || lower === '1';

  if (format !== 'Series' || seasons.length === 0) {
    return {
      state: isAllKeyword || raw.length > 0 ? 'all' : 'none',
      bySeason: {},
      totalDownloaded: isAllKeyword || raw.length > 0 ? 1 : 0,
      totalEpisodes: 1,
      label: isAllKeyword || raw.length > 0 ? 'Downloaded' : 'Not downloaded',
    };
  }

  const bySeason: Record<number, number[]> = {};
  if (isAllKeyword) {
    seasons.forEach((s) => {
      bySeason[s.season] = Array.from({ length: s.episodes }, (_, i) => i + 1);
    });
    return {
      state: 'all',
      bySeason,
      totalDownloaded: totalEpisodes,
      totalEpisodes,
      label: 'Downloaded (All)',
    };
  }

  // Parse "S1: All; S2: 1-4, 6"
  const parts = raw.split(/[;|]/).map((p) => p.trim()).filter(Boolean);
  parts.forEach((part) => {
    const match = part.match(/^s(\d+)\s*:\s*(.+)$/i);
    if (!match) return;
    const seasonNum = parseInt(match[1], 10);
    const spec = seasons.find((s) => s.season === seasonNum);
    const maxEp = spec ? spec.episodes : 999;
    const body = match[2].trim();
    if (/^all$/i.test(body)) {
      bySeason[seasonNum] = Array.from({ length: spec ? spec.episodes : 0 }, (_, i) => i + 1);
      return;
    }
    const eps = new Set<number>();
    body.split(',').forEach((chunk) => {
      const token = chunk.trim();
      const range = token.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (range) {
        const a = Math.max(1, parseInt(range[1], 10));
        const b = Math.min(maxEp, parseInt(range[2], 10));
        for (let k = a; k <= b; k++) eps.add(k);
      } else {
        const single = parseInt(token, 10);
        if (!isNaN(single) && single >= 1 && single <= maxEp) eps.add(single);
      }
    });
    if (eps.size > 0) {
      bySeason[seasonNum] = Array.from(eps).sort((a, b) => a - b);
    }
  });

  const totalDownloaded = seasons.reduce(
    (sum, s) => sum + (bySeason[s.season]?.length || 0),
    0
  );

  if (totalDownloaded === 0) {
    return {
      state: 'none',
      bySeason: {},
      totalDownloaded: 0,
      totalEpisodes,
      label: 'Not downloaded',
    };
  }
  if (totalEpisodes > 0 && totalDownloaded >= totalEpisodes) {
    return {
      state: 'all',
      bySeason,
      totalDownloaded: totalEpisodes,
      totalEpisodes,
      label: 'Downloaded (All)',
    };
  }
  return {
    state: 'partial',
    bySeason,
    totalDownloaded,
    totalEpisodes,
    label: `${totalDownloaded}/${totalEpisodes} eps downloaded`,
  };
}

export function serializeDownloaded(
  bySeason: Record<number, number[]>,
  seasons: SeasonSpec[]
): string {
  if (seasons.length === 0) return '';
  const totalEpisodes = seasons.reduce((acc, s) => acc + s.episodes, 0);
  const totalSelected = seasons.reduce(
    (acc, s) => acc + (bySeason[s.season]?.length || 0),
    0
  );
  if (totalSelected === 0) return '';
  if (totalEpisodes > 0 && totalSelected >= totalEpisodes) return 'All';

  const parts: string[] = [];
  seasons.forEach((s) => {
    const eps = bySeason[s.season] || [];
    if (eps.length === 0) return;
    if (eps.length >= s.episodes) {
      parts.push(`S${s.season}: All`);
    } else {
      parts.push(`S${s.season}: ${compressRanges(eps)}`);
    }
  });
  return parts.join('; ');
}

export function isItemDownloaded(
  item: Pick<CatalogItem, 'downloaded' | 'format' | 'details'>
): boolean {
  return parseDownloaded(item.downloaded, item.format, item.details).state !== 'none';
}

export function formatSeriesDetails(episodesPerSeason: number[]): string {
  if (episodesPerSeason.length === 0) return 'N/A';
  if (episodesPerSeason.length === 1) {
    const eps = episodesPerSeason[0] || 0;
    return eps > 0 ? `S1, Eps 1-${eps}` : 'S1';
  }
  const breakdown = episodesPerSeason
    .map((count, i) => `S${i + 1}: ${count}`)
    .join(', ');
  return `${episodesPerSeason.length} Seasons · ${breakdown}`;
}

export function parseTags(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  raw.split(',').forEach((part) => {
    const trimmed = part.trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  });
  return out;
}

export function serializeTags(tags: string[]): string {
  return parseTags(tags.join(',')).join(', ');
}

export function parseRewatches(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed
        .map((d) => String(d || '').trim())
        .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
        .sort((a, b) => b.localeCompare(a));
    }
  } catch {
    // Fallback to comma-separated dates
    return raw
      .split(',')
      .map((d) => d.trim())
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort((a, b) => b.localeCompare(a));
  }
  return [];
}

export function serializeRewatches(dates: string[]): string {
  const clean = dates
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort((a, b) => b.localeCompare(a));
  return clean.length > 0 ? JSON.stringify(clean) : '';
}

export function parseSeasonLogs(raw?: string): Record<number, SeasonLogEntry> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const out: Record<number, SeasonLogEntry> = {};
      Object.entries(parsed).forEach(([k, v]) => {
        const num = parseInt(k, 10);
        if (!isNaN(num) && num > 0 && v && typeof v === 'object') {
          const entry = v as Partial<SeasonLogEntry>;
          out[num] = {
            status: normalizeStatus(String(entry.status || 'Unwatched')),
            dateStarted: String(entry.dateStarted || ''),
            dateWatched: String(entry.dateWatched || ''),
          };
        }
      });
      return out;
    }
  } catch {
    // Ignore malformed JSON
  }
  return {};
}

export function serializeSeasonLogs(logs: Record<number, SeasonLogEntry>): string {
  const cleaned: Record<string, SeasonLogEntry> = {};
  Object.entries(logs).forEach(([k, v]) => {
    if (v.status !== 'Unwatched' || v.dateStarted || v.dateWatched) {
      cleaned[k] = {
        status: v.status,
        ...(v.dateStarted ? { dateStarted: v.dateStarted } : {}),
        ...(v.dateWatched ? { dateWatched: v.dateWatched } : {}),
      };
    }
  });
  return Object.keys(cleaned).length > 0 ? JSON.stringify(cleaned) : '';
}

export function normalizeTitleKey(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function formatRating(rating: number): string {
  if (!rating || rating <= 0) return '—';
  const rounded = Math.round(rating * 2) / 2;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

