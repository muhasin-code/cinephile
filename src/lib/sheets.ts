import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  SheetsSnapshot,
  WatchStatus,
  WishlistItem,
  WishlistPriority,
} from '../types/cinephile';
import { FRANCHISE_ORDER, LIST_ORDER_STORAGE_KEY } from './constants';
import { normalizeFormat, normalizeStatus } from './parsers';
import { SAMPLE_CATALOG, SAMPLE_WISHLIST } from './sampleData';

const SHEETS_API_URL = (import.meta.env.VITE_SHEETS_API_URL as string | undefined)?.trim() || '';
const SHEETS_TOKEN = (import.meta.env.VITE_SHEETS_TOKEN as string | undefined)?.trim() || '';

const SNAPSHOT_CACHE_KEY = 'cinephile_sheets_snapshot_v1';
const CUSTOM_LISTS_KEY = 'cinephile_custom_lists_v1';

export function isSheetsConfigured(): boolean {
  return SHEETS_API_URL.length > 0;
}

export function loadCustomListsMeta(): Record<string, CustomListMeta> {
  try {
    const raw = localStorage.getItem(CUSTOM_LISTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // Ignore storage errors
  }
  return {};
}

export function saveCustomListsMeta(meta: Record<string, CustomListMeta>) {
  try {
    localStorage.setItem(CUSTOM_LISTS_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export function loadListOrder(): string[] {
  try {
    const raw = localStorage.getItem(LIST_ORDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((s) => String(s || '').trim()).filter(Boolean);
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function saveListOrder(order: string[]) {
  try {
    localStorage.setItem(LIST_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {
    // Ignore storage errors
  }
}

function getField(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const target = candidate.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    for (const k of keys) {
      const normalized = k.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (normalized === target) {
        const val = row[k];
        return val === null || val === undefined ? '' : String(val).trim();
      }
    }
  }
  return '';
}

function mapRawRow(tab: FranchiseId, row: Record<string, unknown>, index: number): CatalogItem {
  const sheetRow = Number(row.sheetRow) || index + 3;
  const slNo = getField(row, ['SL No', 'SL', 'No', '#', 'Order', 'Serial']) || String(index + 1);
  const parsedSl = parseInt(slNo, 10);
  const watchOrder = !isNaN(parsedSl) ? parsedSl : index + 1;
  const ratingRaw = parseFloat(getField(row, ['Rating', 'My Rating', 'Score', 'Stars']));
  const progressRaw = parseInt(getField(row, ['Progress', 'Episodes Watched', 'Ep Progress']), 10);
  const queueOrderRaw = parseInt(
    getField(row, ['Queue Order', 'To-Watch Order', 'Priority', 'Precedence', 'Queue Rank']),
    10
  );

  return {
    id: `${tab}-${sheetRow}`,
    tab,
    sheetRow,
    watchOrder,
    slNo,
    title: getField(row, ['Title', 'Name']) || 'Untitled',
    format: normalizeFormat(getField(row, ['Format', 'Type'])),
    details: getField(row, ['Details', 'Episodes', 'Season']) || 'N/A',
    releaseDate: getField(row, ['Release Date', 'Year', 'Release', 'Release Year']) || 'TBD',
    duration: getField(row, ['Duration', 'Runtime', 'Length']) || 'TBD',
    era: getField(row, ['Era / Phase', 'Era', 'Phase', 'Saga', 'Category']),
    notes: getField(row, ['Notes', 'Note', 'Comments', 'Thoughts']),
    status: normalizeStatus(getField(row, ['Status', 'Watch Status', 'State'])),
    rating: !isNaN(ratingRaw) ? Math.min(5, Math.max(0, ratingRaw)) : 0,
    dateStarted: getField(row, ['Date Started', 'Start Date', 'Started Watching', 'Watch Start']),
    dateWatched: getField(row, ['Date Watched', 'Watched Date', 'Completed Date', 'Date Finished', 'End Date']),
    progress: !isNaN(progressRaw) ? Math.max(0, progressRaw) : 0,
    downloaded: getField(row, ['Downloaded', 'Download', 'Offline', 'Downloaded Status']),
    queueOrder: !isNaN(queueOrderRaw) && queueOrderRaw > 0 ? queueOrderRaw : 0,
    tags: getField(row, ['Tags', 'Tag', 'Moods', 'Labels']),
    rewatches: getField(row, ['Rewatches', 'Rewatch Dates', 'Rewatch Log']),
    seasonLogs: getField(row, ['Season Logs', 'Season Status', 'Seasons Log']),
  };
}

function normalizeWishlistPriority(raw: string): WishlistPriority {
  const lower = raw.trim().toLowerCase();
  if (lower === 'high' || lower === 'urgent' || lower === 'priority') return 'high';
  if (lower === 'upcoming' || lower === 'soon' || lower === 'future') return 'upcoming';
  return 'normal';
}

function mapWishlistRow(row: Record<string, unknown>, index: number): WishlistItem {
  const sheetRow = Number(row.sheetRow) || index + 3;
  const mediaRaw = getField(row, ['Media Type', 'Type', 'Format']).toLowerCase();
  const tmdbRaw = parseInt(getField(row, ['TMDB ID']), 10);
  return {
    id: `wish-${sheetRow}`,
    sheetRow,
    title: getField(row, ['Title', 'Name']) || 'Untitled',
    mediaType: mediaRaw === 'tv' || mediaRaw === 'series' ? 'tv' : 'movie',
    year: getField(row, ['Year', 'Release Date']),
    tmdbId: !isNaN(tmdbRaw) && tmdbRaw > 0 ? tmdbRaw : null,
    posterPath: getField(row, ['Poster Path']),
    backdropPath: getField(row, ['Backdrop Path']),
    overview: getField(row, ['Overview']),
    whereToWatch: getField(row, ['Where to Watch', 'Platform']),
    notes: getField(row, ['Notes']),
    addedAt: getField(row, ['Added At']),
    priority: normalizeWishlistPriority(getField(row, ['Priority', 'Tier', 'Wishlist Priority'])),
  };
}

export function deriveListOrder(
  items: CatalogItem[],
  explicitNames?: string[]
): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  const push = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed || trimmed.toLowerCase() === 'wishlist' || seen.has(trimmed)) return;
    seen.add(trimmed);
    ordered.push(trimmed);
  };

  const savedOrder = loadListOrder();
  savedOrder.forEach(push);
  (explicitNames || []).forEach(push);
  FRANCHISE_ORDER.forEach(push);
  items.forEach((i) => push(i.tab));
  return ordered;
}

export function loadCachedSnapshot(): SheetsSnapshot {
  try {
    const raw = localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SheetsSnapshot>;
      if (Array.isArray(parsed.items) && parsed.items.length > 0) {
        const listNames = deriveListOrder(parsed.items, parsed.listNames);
        if (isSheetsConfigured() && parsed.source === 'live') {
          return {
            items: parsed.items,
            wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
            listNames,
            updatedAt: parsed.updatedAt || new Date().toISOString(),
            source: 'live',
          };
        }
        if (!isSheetsConfigured()) {
          return {
            items: parsed.items,
            wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
            listNames,
            updatedAt: parsed.updatedAt || new Date().toISOString(),
            source: parsed.source || 'sample',
          };
        }
      }
    }
  } catch {
    // Fall back to sample data
  }

  return {
    items: SAMPLE_CATALOG,
    wishlist: SAMPLE_WISHLIST,
    listNames: [...FRANCHISE_ORDER],
    updatedAt: new Date().toISOString(),
    source: 'sample',
  };
}

export function saveSnapshotCache(snapshot: SheetsSnapshot) {
  try {
    localStorage.setItem(SNAPSHOT_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage errors
  }
}

export async function fetchAllTabs(): Promise<SheetsSnapshot> {
  if (!isSheetsConfigured()) {
    return loadCachedSnapshot();
  }

  const res = await fetch(SHEETS_API_URL, { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Sheet fetch failed (${res.status})`);
  }

  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || 'Apps Script returned an error');
  }

  const tabsObj = json.tabs && typeof json.tabs === 'object' ? (json.tabs as Record<string, { rows?: Record<string, unknown>[] }>) : {};
  const tabKeys = Object.keys(tabsObj).filter((k) => k.toLowerCase() !== 'wishlist');

  const items: CatalogItem[] = [];
  tabKeys.forEach((tab) => {
    const rows = Array.isArray(tabsObj[tab]?.rows) ? tabsObj[tab].rows! : [];
    rows.forEach((row: Record<string, unknown>, idx: number) => {
      items.push(mapRawRow(tab, row, idx));
    });
  });

  const wishRows = Array.isArray(json.wishlist?.rows) ? json.wishlist.rows : [];
  const wishlist = wishRows.map((row: Record<string, unknown>, idx: number) =>
    mapWishlistRow(row, idx)
  );

  const snapshot: SheetsSnapshot = {
    items,
    wishlist,
    listNames: deriveListOrder(items, tabKeys),
    updatedAt: json.updatedAt || new Date().toISOString(),
    source: 'live',
  };
  saveSnapshotCache(snapshot);
  return snapshot;
}

/**
 * Posts mutations as text/plain JSON to avoid CORS preflight failures with Apps Script Web Apps.
 */
async function postAction(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (!isSheetsConfigured()) {
    return { ok: true, localOnly: true };
  }
  const res = await fetch(SHEETS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      ...payload,
      token: SHEETS_TOKEN,
    }),
  });
  if (!res.ok) {
    throw new Error(`Sync failed (${res.status})`);
  }
  const data = await res.json();
  if (!data.ok) {
    throw new Error(data.error || 'Sheet update rejected');
  }
  return data;
}

export function syncStatusUpdate(
  tab: FranchiseId,
  sheetRow: number,
  status: WatchStatus,
  dateWatched?: string,
  progress?: number,
  dateStarted?: string,
  queueOrder?: number
) {
  return postAction({
    action: 'updateStatus',
    tab,
    sheetRow,
    status,
    dateWatched,
    progress,
    ...(dateStarted !== undefined ? { dateStarted } : {}),
    ...(queueOrder !== undefined ? { queueOrder } : {}),
  });
}

export function syncFieldUpdate(
  tab: FranchiseId,
  sheetRow: number,
  field:
    | 'notes'
    | 'rating'
    | 'dateStarted'
    | 'dateWatched'
    | 'progress'
    | 'downloaded'
    | 'queueOrder'
    | 'tags'
    | 'rewatches'
    | 'seasonLogs',
  value: string | number
) {
  return postAction({ action: 'updateField', tab, sheetRow, field, value });
}

export function syncAddTitle(
  tab: FranchiseId,
  item: Omit<CatalogItem, 'id' | 'tab' | 'sheetRow' | 'watchOrder' | 'slNo'>,
  options?: { insertBeforeSheetRow?: number; position?: number }
) {
  return postAction({
    action: 'addTitle',
    tab,
    item,
    ...(options?.insertBeforeSheetRow ? { insertBeforeSheetRow: options.insertBeforeSheetRow } : {}),
    ...(options?.position ? { position: options.position } : {}),
  });
}

export function syncCreateList(name: string) {
  return postAction({ action: 'createList', name });
}

export function syncRenameList(oldName: string, newName: string) {
  return postAction({ action: 'renameList', oldName, newName });
}

export function syncDeleteList(name: string) {
  return postAction({ action: 'deleteList', name });
}

export function syncMoveTitle(
  fromTab: FranchiseId,
  sheetRow: number,
  toTab: FranchiseId,
  item: Omit<CatalogItem, 'id' | 'tab' | 'sheetRow' | 'watchOrder' | 'slNo'>,
  options?: { insertBeforeSheetRow?: number; position?: number }
) {
  return postAction({
    action: 'moveTitle',
    fromTab,
    sheetRow,
    toTab,
    item,
    ...(options?.insertBeforeSheetRow ? { insertBeforeSheetRow: options.insertBeforeSheetRow } : {}),
    ...(options?.position ? { position: options.position } : {}),
  });
}

export function syncUpdateTitleMeta(
  tab: FranchiseId,
  sheetRow: number,
  item: Pick<CatalogItem, 'title' | 'format' | 'details' | 'releaseDate' | 'duration' | 'era'>
) {
  return postAction({
    action: 'updateMeta',
    tab,
    sheetRow,
    item,
  });
}

export function syncDeleteTitle(tab: FranchiseId, sheetRow: number) {
  return postAction({
    action: 'deleteTitle',
    tab,
    sheetRow,
  });
}

export function syncReorderTitle(tab: FranchiseId, sheetRow: number, targetPosition: number) {
  return postAction({
    action: 'reorderTitle',
    tab,
    sheetRow,
    targetPosition,
  });
}

export function syncAddToWishlist(item: Omit<WishlistItem, 'id' | 'sheetRow'>) {
  return postAction({ action: 'addToWishlist', item });
}

export function syncUpdateWishlistPriority(sheetRow: number, priority: WishlistPriority) {
  return postAction({ action: 'updateWishlistPriority', sheetRow, priority });
}

export function syncRemoveFromWishlist(sheetRow: number) {
  return postAction({ action: 'removeFromWishlist', sheetRow });
}
