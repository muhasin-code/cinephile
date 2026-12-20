export type FranchiseId = string;

export type WatchStatus = 'Unwatched' | 'To-Watch' | 'Watching' | 'Watched';

export type TitleFormat = 'Movie' | 'Series' | 'Short' | 'Special';

export type RouteView =
  | { page: 'home' }
  | { page: 'towatch' }
  | { page: 'all' }
  | { page: 'offline' }
  | { page: 'franchise'; franchise: FranchiseId }
  | { page: 'wishlist' }
  | { page: 'stats' };

export interface SeasonLogEntry {
  status: WatchStatus;
  dateStarted?: string;
  dateWatched?: string;
}

export interface CatalogItem {
  id: string;
  tab: FranchiseId;
  sheetRow: number;
  watchOrder: number;
  slNo: string;
  title: string;
  format: TitleFormat;
  details: string;
  releaseDate: string;
  duration: string;
  era: string;
  notes: string;
  status: WatchStatus;
  rating: number; // 0 = unrated, 0.5-5
  dateStarted?: string; // YYYY-MM-DD or '' (used for series)
  dateWatched: string; // YYYY-MM-DD or '' (finished date for series, date watched for movies)
  progress: number; // episodes watched for series
  downloaded?: string; // '' | 'All' | 'S1: All; S2: 1-4, 6'
  queueOrder?: number; // local precedence inside To-Watch / Watching (1 = highest)
  tags?: string; // comma-separated personal moods/tags
  rewatches?: string; // JSON array of YYYY-MM-DD strings
  seasonLogs?: string; // JSON map of season number -> SeasonLogEntry
}

export type WishlistPriority = 'high' | 'normal' | 'upcoming';

export interface WishlistItem {
  id: string;
  sheetRow: number;
  title: string;
  mediaType: 'movie' | 'tv';
  year: string;
  tmdbId: number | null;
  posterPath: string;
  backdropPath: string;
  overview: string;
  whereToWatch: string;
  notes: string;
  addedAt: string;
  priority?: WishlistPriority;
}

export interface TmdbMeta {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  year: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  overview: string;
  rating: number | null;
  genres: string[];
  seasonNumber?: number | null;
  fetchedAt: number;
  notFound?: boolean;
}

export interface TmdbRichInfo {
  director: string;
  cast: string[];
  trailerUrl: string | null;
  fetchedAt: number;
}

export interface TmdbEpisodeInfo {
  episodeNumber: number;
  name: string;
  runtime: number | null;
  airDate: string;
}

export interface TmdbFullDetails {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  releaseDate: string; // "2024" or "2022–Present" or "2019–2023"
  duration: string; // "148 min" or "~45 min/ep" or "TBD"
  runtimeMinutes: number | null;
  startYear: string;
  endYear: string;
  isOngoing: boolean;
  episodesPerSeason: number[];
  overview: string;
  genres: string[];
}

export interface TmdbSearchResult {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  year: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  posterPath: string;
  backdropPath: string;
  overview: string;
  rating: number | null;
}

export interface CustomListMeta {
  id: string;
  label?: string;
  tagline?: string;
  accent: string;
}

export interface SheetsSnapshot {
  items: CatalogItem[];
  wishlist: WishlistItem[];
  listNames: string[];
  updatedAt: string;
  source: 'live' | 'sample';
}

export interface ToastMessage {
  id: string;
  kind: 'info' | 'success' | 'error';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export type SyncState = 'idle' | 'syncing' | 'synced' | 'offline' | 'sample';

export interface FranchiseConfig {
  id: FranchiseId;
  label: string;
  shortLabel: string;
  wordmark: string;
  tagline: string;
  accent: string;
  accentContrast: string;
  gradientFrom: string;
  gradientTo: string;
  backdrop: string;
  isCustom?: boolean;
}
