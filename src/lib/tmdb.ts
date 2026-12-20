import {
  CatalogItem,
  TitleFormat,
  TmdbEpisodeInfo,
  TmdbFullDetails,
  TmdbMeta,
  TmdbRichInfo,
  TmdbSearchResult,
} from '../types/cinephile';
import { getSeasonBreakdown, parseDetails, parseReleaseYear } from './parsers';

const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG = 'https://image.tmdb.org/t/p';
const CACHE_STORAGE_KEY = 'cinephile_tmdb_cache_v1';
const RICH_CACHE_KEY = 'cinephile_tmdb_rich_v1';
const EPISODES_CACHE_KEY = 'cinephile_tmdb_episodes_v1';

const TMDB_KEY = (import.meta.env.VITE_TMDB_KEY as string | undefined)?.trim() || '';

let memoryCache: Record<string, TmdbMeta> | null = null;
let richMemoryCache: Record<string, TmdbRichInfo> | null = null;
let episodesMemoryCache: Record<string, TmdbEpisodeInfo[]> | null = null;
const inflight = new Map<string, Promise<TmdbMeta | null>>();
const richInflight = new Map<string, Promise<TmdbRichInfo | null>>();
const episodesInflight = new Map<string, Promise<TmdbEpisodeInfo[]>>();

const GENRE_MAP: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
  10759: 'Action & Adventure',
  10765: 'Sci-Fi & Fantasy',
};

export function hasTmdbKey(): boolean {
  return TMDB_KEY.length > 0;
}

function loadCache(): Record<string, TmdbMeta> {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    memoryCache = raw ? JSON.parse(raw) : {};
  } catch {
    memoryCache = {};
  }
  return memoryCache!;
}

function persistCache() {
  if (!memoryCache) return;
  try {
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(memoryCache));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getTmdbCacheKey(title: string, releaseDate: string, details?: string): string {
  const { year } = parseReleaseYear(releaseDate);
  const { seasonNumber } = parseDetails(details || '');
  const base = `${title.trim().toLowerCase()}::${year || 'any'}`;
  return seasonNumber ? `${base}::s${seasonNumber}` : base;
}

export function getCachedTmdbMeta(
  title: string,
  releaseDate: string,
  details?: string
): TmdbMeta | null {
  const cache = loadCache();
  const key = getTmdbCacheKey(title, releaseDate, details);
  const entry = cache[key];
  if (!entry || entry.notFound) return null;
  return entry;
}

export function posterUrlFromPath(path?: string | null, size = 'w500'): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${TMDB_IMG}/${size}${path}`;
}

export function backdropUrlFromPath(path?: string | null, size = 'w1280'): string | null {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return `${TMDB_IMG}/${size}${path}`;
}

/**
 * Fetches metadata for a catalog item, checking cache keyed by title+year(+season).
 * For series rows with a season detected in Details, attempts to load the season-specific poster.
 */
export async function fetchTmdbForItem(item: Pick<CatalogItem, 'title' | 'releaseDate' | 'format' | 'details'>): Promise<TmdbMeta | null> {
  if (!TMDB_KEY) return null;

  const cache = loadCache();
  const cacheKey = getTmdbCacheKey(item.title, item.releaseDate, item.details);
  if (cache[cacheKey]) {
    return cache[cacheKey].notFound ? null : cache[cacheKey];
  }

  if (inflight.has(cacheKey)) {
    return inflight.get(cacheKey)!;
  }

  const task = (async (): Promise<TmdbMeta | null> => {
    try {
      const isTv = item.format === 'Series';
      const { year } = parseReleaseYear(item.releaseDate);
      const { seasonNumber } = parseDetails(item.details, item.format);
      const endpoint = isTv ? 'tv' : 'movie';
      const yearParam = year ? (isTv ? `&first_air_date_year=${year}` : `&year=${year}`) : '';

      let searchRes = await fetch(
        `${TMDB_BASE}/search/${endpoint}?api_key=${encodeURIComponent(TMDB_KEY)}&query=${encodeURIComponent(item.title)}${yearParam}&include_adult=false`
      );
      let data = searchRes.ok ? await searchRes.json() : { results: [] };
      let match = data.results?.[0];

      // Retry without year hint if no strict match
      if (!match && year) {
        searchRes = await fetch(
          `${TMDB_BASE}/search/${endpoint}?api_key=${encodeURIComponent(TMDB_KEY)}&query=${encodeURIComponent(item.title)}&include_adult=false`
        );
        data = searchRes.ok ? await searchRes.json() : { results: [] };
        match = data.results?.[0];
      }

      if (!match) {
        cache[cacheKey] = {
          tmdbId: 0,
          mediaType: endpoint,
          title: item.title,
          year: year ? String(year) : '',
          posterUrl: null,
          backdropUrl: null,
          overview: '',
          rating: null,
          genres: [],
          seasonNumber,
          fetchedAt: Date.now(),
          notFound: true,
        };
        persistCache();
        return null;
      }

      let posterPath: string | null = match.poster_path || null;
      let overview: string = match.overview || '';

      // For series rows, attempt season-specific poster lookup
      if (isTv && seasonNumber && seasonNumber > 0) {
        try {
          const seasonRes = await fetch(
            `${TMDB_BASE}/tv/${match.id}/season/${seasonNumber}?api_key=${encodeURIComponent(TMDB_KEY)}`
          );
          if (seasonRes.ok) {
            const seasonData = await seasonRes.json();
            if (seasonData.poster_path) {
              posterPath = seasonData.poster_path;
            }
            if (seasonData.overview) {
              overview = seasonData.overview;
            }
          }
        } catch {
          // Keep series poster as fallback
        }
      }

      const genreIds: number[] = Array.isArray(match.genre_ids) ? match.genre_ids : [];
      const meta: TmdbMeta = {
        tmdbId: match.id,
        mediaType: endpoint,
        title: match.title || match.name || item.title,
        year: String(match.release_date || match.first_air_date || '').slice(0, 4),
        posterUrl: posterUrlFromPath(posterPath, 'w500'),
        backdropUrl: backdropUrlFromPath(match.backdrop_path, 'w1280'),
        overview,
        rating: typeof match.vote_average === 'number' && match.vote_average > 0 ? Math.round(match.vote_average * 10) / 10 : null,
        genres: genreIds.map((id) => GENRE_MAP[id]).filter(Boolean).slice(0, 3),
        seasonNumber,
        fetchedAt: Date.now(),
      };

      cache[cacheKey] = meta;
      persistCache();
      return meta;
    } catch {
      return null;
    } finally {
      inflight.delete(cacheKey);
    }
  })();

  inflight.set(cacheKey, task);
  return task;
}

/**
 * Searches TMDB multi endpoint for Add Title and Wishlist modals.
 */
export async function searchTmdbMulti(query: string): Promise<TmdbSearchResult[]> {
  if (!TMDB_KEY || !query.trim()) return [];
  try {
    const res = await fetch(
      `${TMDB_BASE}/search/multi?api_key=${encodeURIComponent(TMDB_KEY)}&query=${encodeURIComponent(query.trim())}&include_adult=false`
    );
    if (!res.ok) return [];
    const data = await res.json();
    const results = Array.isArray(data.results) ? data.results : [];
    return results
      .filter((r: { media_type?: string }) => r.media_type === 'movie' || r.media_type === 'tv')
      .slice(0, 8)
      .map((r: Record<string, unknown>) => ({
        tmdbId: Number(r.id),
        mediaType: r.media_type === 'tv' ? 'tv' : 'movie',
        title: String(r.title || r.name || 'Untitled'),
        year: String(r.release_date || r.first_air_date || '').slice(0, 4),
        posterUrl: posterUrlFromPath(r.poster_path as string | null, 'w342'),
        backdropUrl: backdropUrlFromPath(r.backdrop_path as string | null, 'w1280'),
        posterPath: String(r.poster_path || ''),
        backdropPath: String(r.backdrop_path || ''),
        overview: String(r.overview || ''),
        rating:
          typeof r.vote_average === 'number' && r.vote_average > 0
            ? Math.round(r.vote_average * 10) / 10
            : null,
      }));
  } catch {
    return [];
  }
}

/**
 * Fetches full movie or TV details (runtime, year span, per-season episode counts)
 * for one-click auto-fill in Add Title and Edit Details forms.
 */
export async function fetchTmdbFullDetails(
  tmdbId: number,
  mediaType: 'movie' | 'tv'
): Promise<TmdbFullDetails | null> {
  if (!TMDB_KEY || !tmdbId) return null;
  try {
    const res = await fetch(
      `${TMDB_BASE}/${mediaType}/${tmdbId}?api_key=${encodeURIComponent(TMDB_KEY)}`
    );
    if (!res.ok) return null;
    const data = await res.json();

    if (mediaType === 'movie') {
      const runtime =
        typeof data.runtime === 'number' && data.runtime > 0 ? Math.round(data.runtime) : null;
      const year = String(data.release_date || '').slice(0, 4);
      return {
        tmdbId,
        mediaType,
        title: String(data.title || 'Untitled'),
        releaseDate: year || 'TBD',
        duration: runtime ? `${runtime} min` : 'TBD',
        runtimeMinutes: runtime,
        startYear: year,
        endYear: '',
        isOngoing: false,
        episodesPerSeason: [],
        overview: String(data.overview || ''),
        genres: Array.isArray(data.genres)
          ? data.genres.map((g: { name?: string }) => String(g.name || '')).filter(Boolean)
          : [],
      };
    }

    const startYear = String(data.first_air_date || '').slice(0, 4);
    const statusText = String(data.status || '').toLowerCase();
    const isOngoing =
      Boolean(data.in_production) ||
      statusText === 'returning series' ||
      statusText === 'in production' ||
      statusText === 'planned';
    const lastYear = String(data.last_air_date || '').slice(0, 4);
    const endYear = isOngoing ? '' : lastYear;

    let releaseDate = 'TBD';
    if (startYear) {
      if (isOngoing) releaseDate = `${startYear}–Present`;
      else if (endYear && endYear !== startYear) releaseDate = `${startYear}–${endYear}`;
      else releaseDate = startYear;
    }

    const runtimes: number[] = Array.isArray(data.episode_run_time)
      ? data.episode_run_time.filter((n: unknown) => typeof n === 'number' && n > 0)
      : [];
    const avgMin =
      runtimes.length > 0
        ? Math.round(runtimes.reduce((a, b) => a + b, 0) / runtimes.length)
        : typeof data.last_episode_to_air?.runtime === 'number' &&
            data.last_episode_to_air.runtime > 0
          ? Math.round(data.last_episode_to_air.runtime)
          : null;

    const rawSeasons: Array<{ season_number?: number; episode_count?: number }> = Array.isArray(
      data.seasons
    )
      ? data.seasons
      : [];
    const regularSeasons = rawSeasons
      .filter((s) => (s.season_number || 0) > 0 && (s.episode_count || 0) > 0)
      .sort((a, b) => (a.season_number || 0) - (b.season_number || 0));

    const episodesPerSeason =
      regularSeasons.length > 0
        ? regularSeasons.map((s) => Number(s.episode_count))
        : data.number_of_episodes
          ? [Number(data.number_of_episodes)]
          : [];

    return {
      tmdbId,
      mediaType,
      title: String(data.name || 'Untitled'),
      releaseDate,
      duration: avgMin ? `~${avgMin} min/ep` : 'TBD',
      runtimeMinutes: avgMin,
      startYear,
      endYear,
      isOngoing,
      episodesPerSeason,
      overview: String(data.overview || ''),
      genres: Array.isArray(data.genres)
        ? data.genres.map((g: { name?: string }) => String(g.name || '')).filter(Boolean)
        : [],
    };
  } catch {
    return null;
  }
}

export async function findAndFetchTmdbDetails(
  title: string,
  releaseDate: string,
  format: CatalogItem['format']
): Promise<TmdbFullDetails | null> {
  if (!TMDB_KEY || !title.trim()) return null;
  const mediaType: 'movie' | 'tv' = format === 'Series' ? 'tv' : 'movie';
  const { year } = parseReleaseYear(releaseDate);
  const yearParam = year ? (mediaType === 'tv' ? `&first_air_date_year=${year}` : `&year=${year}`) : '';

  try {
    let res = await fetch(
      `${TMDB_BASE}/search/${mediaType}?api_key=${encodeURIComponent(TMDB_KEY)}&query=${encodeURIComponent(title.trim())}${yearParam}&include_adult=false`
    );
    let data = res.ok ? await res.json() : { results: [] };
    let match = data.results?.[0];

    if (!match && year) {
      res = await fetch(
        `${TMDB_BASE}/search/${mediaType}?api_key=${encodeURIComponent(TMDB_KEY)}&query=${encodeURIComponent(title.trim())}&include_adult=false`
      );
      data = res.ok ? await res.json() : { results: [] };
      match = data.results?.[0];
    }

    if (!match?.id) return null;
    return await fetchTmdbFullDetails(Number(match.id), mediaType);
  } catch {
    return null;
  }
}

function loadRichCache(): Record<string, TmdbRichInfo> {
  if (richMemoryCache) return richMemoryCache;
  try {
    const raw = localStorage.getItem(RICH_CACHE_KEY);
    richMemoryCache = raw ? JSON.parse(raw) : {};
  } catch {
    richMemoryCache = {};
  }
  return richMemoryCache!;
}

function persistRichCache() {
  if (!richMemoryCache) return;
  try {
    localStorage.setItem(RICH_CACHE_KEY, JSON.stringify(richMemoryCache));
  } catch {
    // Ignore storage errors
  }
}

export function getCachedTmdbRichInfo(
  tmdbId: number,
  mediaType: 'movie' | 'tv'
): TmdbRichInfo | null {
  if (!tmdbId) return null;
  const cache = loadRichCache();
  return cache[`${mediaType}:${tmdbId}`] || null;
}

export async function fetchTmdbRichInfo(
  tmdbId: number,
  mediaType: 'movie' | 'tv'
): Promise<TmdbRichInfo | null> {
  if (!TMDB_KEY || !tmdbId) return null;
  const key = `${mediaType}:${tmdbId}`;
  const cache = loadRichCache();
  if (cache[key]) return cache[key];
  if (richInflight.has(key)) return richInflight.get(key)!;

  const task = (async (): Promise<TmdbRichInfo | null> => {
    try {
      const res = await fetch(
        `${TMDB_BASE}/${mediaType}/${tmdbId}?api_key=${encodeURIComponent(TMDB_KEY)}&append_to_response=credits,videos`
      );
      if (!res.ok) return null;
      const data = await res.json();

      let director = '';
      if (mediaType === 'movie') {
        const crew: Array<{ job?: string; name?: string }> = Array.isArray(data.credits?.crew)
          ? data.credits.crew
          : [];
        const directors = crew
          .filter((c) => c.job === 'Director' && c.name)
          .map((c) => String(c.name))
          .slice(0, 2);
        director = directors.join(', ');
      } else {
        const creators: Array<{ name?: string }> = Array.isArray(data.created_by)
          ? data.created_by
          : [];
        director = creators
          .map((c) => String(c.name || ''))
          .filter(Boolean)
          .slice(0, 2)
          .join(', ');
        if (!director && Array.isArray(data.credits?.crew)) {
          const fallback = (data.credits.crew as Array<{ job?: string; name?: string }>).find(
            (c) => (c.job === 'Executive Producer' || c.job === 'Director') && c.name
          );
          if (fallback?.name) director = String(fallback.name);
        }
      }

      const rawCast: Array<{ name?: string }> = Array.isArray(data.credits?.cast)
        ? data.credits.cast
        : [];
      const cast = rawCast
        .map((c) => String(c.name || '').trim())
        .filter(Boolean)
        .slice(0, 5);

      const videos: Array<{ site?: string; type?: string; official?: boolean; key?: string }> =
        Array.isArray(data.videos?.results) ? data.videos.results : [];
      const yt = videos.filter((v) => v.site === 'YouTube' && v.key);
      const pickedVideo =
        yt.find((v) => v.type === 'Trailer' && v.official) ||
        yt.find((v) => v.type === 'Trailer') ||
        yt.find((v) => v.type === 'Teaser') ||
        yt[0];

      const rich: TmdbRichInfo = {
        director,
        cast,
        trailerUrl: pickedVideo?.key
          ? `https://www.youtube.com/watch?v=${encodeURIComponent(pickedVideo.key)}`
          : null,
        fetchedAt: Date.now(),
      };

      cache[key] = rich;
      persistRichCache();
      return rich;
    } catch {
      return null;
    } finally {
      richInflight.delete(key);
    }
  })();

  richInflight.set(key, task);
  return task;
}

function loadEpisodesCache(): Record<string, TmdbEpisodeInfo[]> {
  if (episodesMemoryCache) return episodesMemoryCache;
  try {
    const raw = localStorage.getItem(EPISODES_CACHE_KEY);
    episodesMemoryCache = raw ? JSON.parse(raw) : {};
  } catch {
    episodesMemoryCache = {};
  }
  return episodesMemoryCache!;
}

function persistEpisodesCache() {
  if (!episodesMemoryCache) return;
  try {
    localStorage.setItem(EPISODES_CACHE_KEY, JSON.stringify(episodesMemoryCache));
  } catch {
    // Ignore storage errors
  }
}

export function getCachedTmdbSeasonEpisodes(
  tmdbId: number,
  seasonNumber: number
): TmdbEpisodeInfo[] | null {
  if (!tmdbId || seasonNumber <= 0) return null;
  const cache = loadEpisodesCache();
  return cache[`${tmdbId}:s${seasonNumber}`] || null;
}

export async function fetchTmdbSeasonEpisodes(
  tmdbId: number,
  seasonNumber: number
): Promise<TmdbEpisodeInfo[]> {
  if (!TMDB_KEY || !tmdbId || seasonNumber <= 0) return [];
  const key = `${tmdbId}:s${seasonNumber}`;
  const cache = loadEpisodesCache();
  if (cache[key]) return cache[key];
  if (episodesInflight.has(key)) return episodesInflight.get(key)!;

  const task = (async (): Promise<TmdbEpisodeInfo[]> => {
    try {
      const res = await fetch(
        `${TMDB_BASE}/tv/${tmdbId}/season/${seasonNumber}?api_key=${encodeURIComponent(TMDB_KEY)}`
      );
      if (!res.ok) return [];
      const data = await res.json();
      const rawEps: Array<Record<string, unknown>> = Array.isArray(data.episodes)
        ? data.episodes
        : [];
      const mapped: TmdbEpisodeInfo[] = rawEps.map((ep) => ({
        episodeNumber: Number(ep.episode_number) || 0,
        name: String(ep.name || '').trim(),
        runtime: typeof ep.runtime === 'number' && ep.runtime > 0 ? Math.round(ep.runtime) : null,
        airDate: String(ep.air_date || ''),
      }));
      cache[key] = mapped;
      persistEpisodesCache();
      return mapped;
    } catch {
      return [];
    } finally {
      episodesInflight.delete(key);
    }
  })();

  episodesInflight.set(key, task);
  return task;
}

export function mapCumulativeEpisodeToSeason(
  cumulativeEp: number,
  details: string,
  format: TitleFormat
): { seasonNumber: number; episodeInSeason: number } | null {
  if (format !== 'Series' || cumulativeEp <= 0) return null;
  const seasons = getSeasonBreakdown(details, format);
  if (seasons.length === 0) return null;

  let remaining = cumulativeEp;
  for (const s of seasons) {
    if (remaining <= s.episodes) {
      return { seasonNumber: s.season, episodeInSeason: remaining };
    }
    remaining -= s.episodes;
  }
  const last = seasons[seasons.length - 1];
  return { seasonNumber: last.season, episodeInSeason: last.episodes };
}

