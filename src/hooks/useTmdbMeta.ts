import { useEffect, useState } from 'react';
import {
  CatalogItem,
  TmdbEpisodeInfo,
  TmdbMeta,
  TmdbRichInfo,
} from '../types/cinephile';
import {
  fetchTmdbForItem,
  fetchTmdbRichInfo,
  fetchTmdbSeasonEpisodes,
  getCachedTmdbMeta,
  getCachedTmdbRichInfo,
  getCachedTmdbSeasonEpisodes,
  getTmdbCacheKey,
  hasTmdbKey,
  mapCumulativeEpisodeToSeason,
} from '../lib/tmdb';

export function useTmdbMeta(
  item: Pick<CatalogItem, 'title' | 'releaseDate' | 'format' | 'details'> | null
): TmdbMeta | null {
  const currentKey = item
    ? getTmdbCacheKey(item.title, item.releaseDate, item.details)
    : '';
  const cached = item
    ? getCachedTmdbMeta(item.title, item.releaseDate, item.details)
    : null;

  const [fetched, setFetched] = useState<{
    key: string;
    meta: TmdbMeta | null;
  } | null>(null);

  useEffect(() => {
    if (!item || cached || !hasTmdbKey()) return;

    let cancelled = false;
    fetchTmdbForItem(item).then((result) => {
      if (!cancelled) {
        setFetched({ key: currentKey, meta: result });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    currentKey,
    cached,
    item?.title,
    item?.releaseDate,
    item?.format,
    item?.details,
  ]);

  if (!item) return null;
  if (cached) return cached;
  return fetched?.key === currentKey ? fetched.meta : null;
}

export function useTmdbRichInfo(meta: TmdbMeta | null): TmdbRichInfo | null {
  const currentKey =
    meta && meta.tmdbId ? `${meta.mediaType}:${meta.tmdbId}` : '';
  const cached =
    meta && meta.tmdbId
      ? getCachedTmdbRichInfo(meta.tmdbId, meta.mediaType)
      : null;

  const [fetched, setFetched] = useState<{
    key: string;
    info: TmdbRichInfo | null;
  } | null>(null);

  useEffect(() => {
    if (!meta || !meta.tmdbId || cached || !hasTmdbKey()) return;

    let cancelled = false;
    fetchTmdbRichInfo(meta.tmdbId, meta.mediaType).then((res) => {
      if (!cancelled) {
        setFetched({ key: currentKey, info: res });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentKey, cached, meta?.tmdbId, meta?.mediaType]);

  if (!meta || !meta.tmdbId) return null;
  if (cached) return cached;
  return fetched?.key === currentKey ? fetched.info : null;
}

export interface NextEpisodeReadout {
  seasonNumber: number;
  episodeInSeason: number;
  info: TmdbEpisodeInfo | null;
}

export function useTmdbNextEpisode(
  item: Pick<CatalogItem, 'format' | 'details' | 'progress'> | null,
  meta: TmdbMeta | null,
  progressOverride?: number
): NextEpisodeReadout | null {
  const currentProgress = progressOverride ?? item?.progress ?? 0;
  const targetCoord =
    item && item.format === 'Series'
      ? mapCumulativeEpisodeToSeason(
          currentProgress + 1,
          item.details,
          item.format
        )
      : null;

  const tmdbId = meta?.mediaType === 'tv' ? meta.tmdbId : 0;
  const seasonNum = targetCoord?.seasonNumber || 0;
  const currentKey = tmdbId && seasonNum ? `${tmdbId}:s${seasonNum}` : '';
  const cached =
    tmdbId && seasonNum
      ? getCachedTmdbSeasonEpisodes(tmdbId, seasonNum)
      : null;

  const [fetched, setFetched] = useState<{
    key: string;
    list: TmdbEpisodeInfo[];
  } | null>(null);

  useEffect(() => {
    if (!tmdbId || !seasonNum || cached || !hasTmdbKey()) return;

    let cancelled = false;
    fetchTmdbSeasonEpisodes(tmdbId, seasonNum).then((res) => {
      if (!cancelled) {
        setFetched({ key: currentKey, list: res });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentKey, cached, tmdbId, seasonNum]);

  if (!targetCoord) return null;
  const episodes = cached ?? (fetched?.key === currentKey ? fetched.list : null);
  const info =
    episodes?.find((ep) => ep.episodeNumber === targetCoord.episodeInSeason) ||
    null;
  return {
    seasonNumber: targetCoord.seasonNumber,
    episodeInSeason: targetCoord.episodeInSeason,
    info,
  };
}
