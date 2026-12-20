import { CatalogItem, CustomListMeta, WishlistItem, WishlistPriority } from '../types/cinephile';
import { normalizeFormat, normalizeStatus, todayIso } from './parsers';

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadJsonBackup(payload: {
  items: CatalogItem[];
  wishlist: WishlistItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  yearlyGoal?: number;
}) {
  const stamp = todayIso();
  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: 2,
      ...payload,
    },
    null,
    2
  );
  triggerDownload(`cinephile-backup-${stamp}.json`, body, 'application/json;charset=utf-8');
}

export interface RestoredBackupPayload {
  items: CatalogItem[];
  wishlist: WishlistItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  yearlyGoal?: number;
}

export function parseJsonBackup(rawText: string): RestoredBackupPayload {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Backup JSON must be an object.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.items)) {
    throw new Error('Invalid Cinephile backup: missing "items" list.');
  }

  const items: CatalogItem[] = obj.items.map((raw, idx) => {
    const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const tab = String(r.tab || 'MCU').trim() || 'MCU';
    const sheetRow = Number(r.sheetRow) || idx + 3;
    const watchOrder = Number(r.watchOrder) || idx + 1;
    const ratingNum = Number(r.rating);
    const clampedRating = !isNaN(ratingNum)
      ? Math.min(5, Math.max(0, Math.round(ratingNum * 2) / 2))
      : 0;
    const progressNum = Number(r.progress);
    const queueNum = Number(r.queueOrder);

    return {
      id: String(r.id || `${tab}-${sheetRow}-${idx}`),
      tab,
      sheetRow,
      watchOrder,
      slNo: String(r.slNo || watchOrder),
      title: String(r.title || '').trim() || 'Untitled',
      format: normalizeFormat(String(r.format || 'Movie')),
      details: String(r.details || 'N/A'),
      releaseDate: String(r.releaseDate || 'TBD'),
      duration: String(r.duration || 'TBD'),
      era: String(r.era || ''),
      notes: String(r.notes || ''),
      status: normalizeStatus(String(r.status || 'Unwatched')),
      rating: clampedRating,
      dateStarted: String(r.dateStarted || ''),
      dateWatched: String(r.dateWatched || ''),
      progress: !isNaN(progressNum) && progressNum > 0 ? Math.round(progressNum) : 0,
      downloaded: String(r.downloaded || ''),
      queueOrder: !isNaN(queueNum) && queueNum > 0 ? Math.round(queueNum) : 0,
      tags: String(r.tags || ''),
      rewatches: String(r.rewatches || ''),
      seasonLogs: String(r.seasonLogs || ''),
    };
  });

  const wishlistRaw = Array.isArray(obj.wishlist) ? obj.wishlist : [];
  const wishlist: WishlistItem[] = wishlistRaw.map((raw, idx) => {
    const w = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const pRaw = String(w.priority || 'normal').toLowerCase();
    const priority: WishlistPriority =
      pRaw === 'high' ? 'high' : pRaw === 'upcoming' ? 'upcoming' : 'normal';
    return {
      id: String(w.id || `wish-${idx + 3}`),
      sheetRow: Number(w.sheetRow) || idx + 3,
      title: String(w.title || '').trim() || 'Untitled',
      mediaType: w.mediaType === 'tv' ? 'tv' : 'movie',
      year: String(w.year || ''),
      tmdbId: typeof w.tmdbId === 'number' && w.tmdbId > 0 ? w.tmdbId : null,
      posterPath: String(w.posterPath || ''),
      backdropPath: String(w.backdropPath || ''),
      overview: String(w.overview || ''),
      whereToWatch: String(w.whereToWatch || ''),
      notes: String(w.notes || ''),
      addedAt: String(w.addedAt || ''),
      priority,
    };
  });

  const listNamesRaw = Array.isArray(obj.listNames)
    ? obj.listNames.map((n) => String(n || '').trim()).filter(Boolean)
    : [];
  const itemTabs = Array.from(new Set(items.map((i) => i.tab)));
  const listNames = Array.from(new Set([...listNamesRaw, ...itemTabs]));

  const customLists: Record<string, CustomListMeta> = {};
  if (obj.customLists && typeof obj.customLists === 'object' && !Array.isArray(obj.customLists)) {
    Object.entries(obj.customLists as Record<string, unknown>).forEach(([k, v]) => {
      if (v && typeof v === 'object') {
        const meta = v as Partial<CustomListMeta>;
        customLists[k] = {
          id: String(meta.id || k),
          label: meta.label ? String(meta.label) : undefined,
          tagline: meta.tagline ? String(meta.tagline) : undefined,
          accent: String(meta.accent || '#E29E48'),
        };
      }
    });
  }

  const yearlyGoal =
    typeof obj.yearlyGoal === 'number' && obj.yearlyGoal > 0
      ? Math.round(obj.yearlyGoal)
      : undefined;

  return {
    items,
    wishlist,
    listNames,
    customLists,
    yearlyGoal,
  };
}

function csvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsvBackup(items: CatalogItem[]) {
  const stamp = todayIso();
  const headers = [
    'Collection',
    'Order',
    'Title',
    'Format',
    'Details',
    'Release Date',
    'Duration',
    'Era / Phase',
    'Status',
    'Rating',
    'Date Started',
    'Date Watched',
    'Progress',
    'Downloaded',
    'Queue Order',
    'Tags',
    'Rewatches',
    'Notes',
  ];

  const rows = items.map((item) =>
    [
      item.tab,
      item.slNo,
      item.title,
      item.format,
      item.details,
      item.releaseDate,
      item.duration,
      item.era,
      item.status,
      item.rating || '',
      item.dateStarted || '',
      item.dateWatched || '',
      item.progress || '',
      item.downloaded || '',
      item.queueOrder || '',
      item.tags || '',
      item.rewatches || '',
      item.notes || '',
    ]
      .map(csvCell)
      .join(',')
  );

  const csv = [headers.join(','), ...rows].join('\n');
  triggerDownload(`cinephile-catalog-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
}
