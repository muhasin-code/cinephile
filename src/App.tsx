/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  CatalogItem,
  CustomListMeta,
  FranchiseId,
  RouteView,
  SyncState,
  ToastMessage,
  WatchStatus,
  WishlistItem,
  WishlistPriority,
} from './types/cinephile';
import {
  deriveListOrder,
  fetchAllTabs,
  isSheetsConfigured,
  loadCachedSnapshot,
  loadCustomListsMeta,
  saveCustomListsMeta,
  saveListOrder,
  saveSnapshotCache,
  syncAddTitle,
  syncAddToWishlist,
  syncCreateList,
  syncDeleteList,
  syncDeleteTitle,
  syncFieldUpdate,
  syncMoveTitle,
  syncRemoveFromWishlist,
  syncRenameList,
  syncReorderTitle,
  syncStatusUpdate,
  syncUpdateTitleMeta,
  syncUpdateWishlistPriority,
} from './lib/sheets';
import {
  getEarlierUnwatched,
  isItemDownloaded,
  parseDetails,
  parseDownloaded,
  todayIso,
} from './lib/parsers';
import { downloadCsvBackup, downloadJsonBackup, parseJsonBackup } from './lib/export';
import { YEARLY_GOAL_STORAGE_KEY } from './lib/constants';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeView } from './components/HomeView';
import { ToWatchView } from './components/ToWatchView';
import { FranchiseView } from './components/FranchiseView';
import { WishlistView } from './components/WishlistView';
import { StatsView } from './components/StatsView';
import { LibraryView } from './components/LibraryView';
import { DetailDrawer } from './components/DetailDrawer';
import { AddTitleModal } from './components/AddTitleModal';
import { CreateListModal } from './components/CreateListModal';
import { ManageListsModal } from './components/ManageListsModal';
import { OrderWarningModal, OrderWarningRequest } from './components/OrderWarningModal';
import { CommandPalette } from './components/CommandPalette';
import { ToastStack } from './components/ToastStack';
import { OfflineIndicator } from './components/OfflineIndicator';

const THEME_STORAGE_KEY = 'cinephile_theme_v3';

export default function App() {
  const initialSnapshot = loadCachedSnapshot();
  const [items, setItems] = useState<CatalogItem[]>(initialSnapshot.items);
  const [wishlist, setWishlist] = useState<WishlistItem[]>(initialSnapshot.wishlist);
  const [listNames, setListNames] = useState<string[]>(initialSnapshot.listNames);
  const [customLists, setCustomLists] = useState<Record<string, CustomListMeta>>(() =>
    loadCustomListsMeta()
  );
  const [snapshotSource, setSnapshotSource] = useState<'live' | 'sample'>(initialSnapshot.source);
  const [syncState, setSyncState] = useState<SyncState>(
    isSheetsConfigured() ? 'syncing' : 'sample'
  );
  const [isLoading, setIsLoading] = useState(false);

  const [route, setRoute] = useState<RouteView>({ page: 'home' });
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [addTitleOpen, setAddTitleOpen] = useState(false);
  const [addTitleDefaultTab, setAddTitleDefaultTab] = useState<FranchiseId>('MCU');
  const [createListOpen, setCreateListOpen] = useState(false);
  const [manageListsOpen, setManageListsOpen] = useState(false);
  const [wishlistAddOpen, setWishlistAddOpen] = useState(false);
  const [orderWarning, setOrderWarning] = useState<OrderWarningRequest | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [yearlyGoal, setYearlyGoal] = useState<number>(() => {
    try {
      const saved = parseInt(localStorage.getItem(YEARLY_GOAL_STORAGE_KEY) || '', 10);
      if (!isNaN(saved) && saved > 0) return saved;
    } catch {
      // default goal
    }
    return 50;
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light') return false;
    } catch {
      // default Midnight Screening Room dark mode
    }
    return true;
  });

  const franchiseSearchRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<CatalogItem[]>(items);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const selectedItem = selectedItemId
    ? items.find((i) => i.id === selectedItemId) || null
    : null;

  const pushToast = useCallback(
    (
      message: string,
      kind: ToastMessage['kind'] = 'info',
      action?: { actionLabel: string; onAction: () => void }
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-3),
        {
          id,
          kind,
          message,
          actionLabel: action?.actionLabel,
          onAction: action?.onAction,
        },
      ]);
      setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        action ? 6000 : 3800
      );
    },
    []
  );

  const handleChangeYearlyGoal = useCallback((nextGoal: number) => {
    const clean = Math.max(1, Math.min(2000, Math.round(nextGoal) || 1));
    setYearlyGoal(clean);
    try {
      localStorage.setItem(YEARLY_GOAL_STORAGE_KEY, String(clean));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0E1117' : '#F5F2EC');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const persistLocal = useCallback(
    (
      nextItems: CatalogItem[],
      nextWishlist: WishlistItem[],
      nextListNames: string[],
      source: 'live' | 'sample'
    ) => {
      saveSnapshotCache({
        items: nextItems,
        wishlist: nextWishlist,
        listNames: nextListNames,
        updatedAt: new Date().toISOString(),
        source,
      });
    },
    []
  );

  const refreshFromSheet = useCallback(
    async (quiet = true) => {
      if (!isSheetsConfigured()) {
        setSyncState('sample');
        if (!quiet) {
          pushToast('Showing sample catalog. Set VITE_SHEETS_API_URL to sync your sheet.', 'info');
        }
        return;
      }

      setSyncState('syncing');
      if (!quiet) setIsLoading(true);
      try {
        const fresh = await fetchAllTabs();
        setItems(fresh.items);
        setWishlist(fresh.wishlist);
        setListNames(fresh.listNames);
        setSnapshotSource('live');
        setSyncState('synced');
        if (!quiet) pushToast('Synced latest changes from Google Sheets.', 'success');
      } catch (err) {
        setSyncState('offline');
        if (!quiet) {
          pushToast(
            err instanceof Error ? `${err.message} — using cached data.` : 'Offline — using cached data.',
            'error'
          );
        }
      } finally {
        setIsLoading(false);
      }
    },
    [pushToast]
  );

  useEffect(() => {
    refreshFromSheet(true);
  }, [refreshFromSheet]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (
        e.key === '/' &&
        !isTyping &&
        !selectedItemId &&
        !addTitleOpen &&
        !createListOpen &&
        !manageListsOpen &&
        !commandOpen &&
        !orderWarning &&
        !wishlistAddOpen
      ) {
        e.preventDefault();
        if (route.page === 'franchise' && franchiseSearchRef.current) {
          franchiseSearchRef.current.focus();
        } else {
          setCommandOpen(true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    route.page,
    selectedItemId,
    addTitleOpen,
    createListOpen,
    manageListsOpen,
    commandOpen,
    orderWarning,
    wishlistAddOpen,
  ]);

  const handleNavigate = useCallback((next: RouteView) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Create a new custom list (creates a new tab in Google Sheets too)
  const handleCreateList = useCallback(
    async (meta: CustomListMeta) => {
      const prevLists = listNames;
      const prevMeta = customLists;
      const nextMeta = { ...customLists, [meta.id]: meta };
      const nextLists = deriveListOrder(items, [...listNames, meta.id]);

      setCustomLists(nextMeta);
      saveCustomListsMeta(nextMeta);
      setListNames(nextLists);
      persistLocal(items, wishlist, nextLists, snapshotSource);
      pushToast(`Created "${meta.id}" list.`, 'success');

      if (!isSheetsConfigured()) {
        if (!addTitleOpen && !selectedItemId) {
          handleNavigate({ page: 'franchise', franchise: meta.id });
        }
        return;
      }

      try {
        await syncCreateList(meta.id);
        setSyncState('synced');
        if (!addTitleOpen && !selectedItemId) {
          handleNavigate({ page: 'franchise', franchise: meta.id });
        }
      } catch (err) {
        setCustomLists(prevMeta);
        saveCustomListsMeta(prevMeta);
        setListNames(prevLists);
        persistLocal(items, wishlist, prevLists, snapshotSource);
        pushToast(
          err instanceof Error ? `Failed to create list: ${err.message}` : 'Failed to create list.',
          'error'
        );
      }
    },
    [
      listNames,
      customLists,
      items,
      wishlist,
      snapshotSource,
      persistLocal,
      pushToast,
      addTitleOpen,
      selectedItemId,
      handleNavigate,
    ]
  );

  // Execute the actual optimistic status mutation + Google Sheets sync
  const commitStatusChange = useCallback(
    async (
      item: CatalogItem,
      nextStatus: WatchStatus,
      dateWatched?: string,
      progress?: number,
      dateStarted?: string
    ) => {
      const prevItems = items;
      const isSeries = item.format === 'Series';

      const isClearingToUnwatched = nextStatus === 'Unwatched';

      const resolvedDateStarted = isClearingToUnwatched
        ? ''
        : dateStarted !== undefined
          ? dateStarted
          : isSeries && nextStatus === 'Watching' && !item.dateStarted
            ? todayIso()
            : item.dateStarted || '';

      const resolvedDate = isClearingToUnwatched
        ? ''
        : dateWatched !== undefined
          ? dateWatched
          : nextStatus === 'Watched' && !item.dateWatched
            ? todayIso()
            : item.dateWatched;

      const resolvedProgress = isClearingToUnwatched
        ? 0
        : progress !== undefined
          ? progress
          : item.progress;

      // Assign local precedence rank when entering To-Watch or Watching; clear when leaving queue
      let resolvedQueueOrder = item.queueOrder || 0;
      if (nextStatus === 'To-Watch' && item.status !== 'To-Watch') {
        const maxRank = items
          .filter((i) => i.status === 'To-Watch')
          .reduce((m, i) => Math.max(m, i.queueOrder || 0), 0);
        resolvedQueueOrder = maxRank + 1;
      } else if (nextStatus === 'Watching' && item.status !== 'Watching') {
        const maxRank = items
          .filter((i) => i.status === 'Watching')
          .reduce((m, i) => Math.max(m, i.queueOrder || 0), 0);
        resolvedQueueOrder = maxRank + 1;
      } else if (nextStatus === 'Unwatched' || nextStatus === 'Watched') {
        resolvedQueueOrder = 0;
      }

      const updated = items.map((entry) =>
        entry.id === item.id
          ? {
              ...entry,
              status: nextStatus,
              dateStarted: resolvedDateStarted,
              dateWatched: resolvedDate,
              progress: resolvedProgress,
              queueOrder: resolvedQueueOrder,
            }
          : entry
      );

      const hadDownload = isItemDownloaded(item);
      setItems(updated);
      persistLocal(updated, wishlist, listNames, snapshotSource);
      if (nextStatus === 'Watched' && hadDownload) {
        pushToast(
          `Marked "${item.title}" as Watched. Clear offline copy?`,
          'success',
          {
            actionLabel: 'Clear DL',
            onAction: () => {
              const latest = itemsRef.current.find((entry) => entry.id === item.id);
              if (latest) {
                setItems((curr) => {
                  const next = curr.map((e) =>
                    e.id === latest.id ? { ...e, downloaded: '' } : e
                  );
                  persistLocal(next, wishlist, listNames, snapshotSource);
                  return next;
                });
                if (isSheetsConfigured()) {
                  syncFieldUpdate(latest.tab, latest.sheetRow, 'downloaded', '')
                    .then(() => setSyncState('synced'))
                    .catch(() => setSyncState('offline'));
                }
                pushToast(`Cleared download for "${latest.title}".`, 'info');
              }
            },
          }
        );
      } else {
        pushToast(`Marked "${item.title}" as ${nextStatus}.`, 'success');
      }

      if (!isSheetsConfigured()) return;

      try {
        await syncStatusUpdate(
          item.tab,
          item.sheetRow,
          nextStatus,
          resolvedDate,
          resolvedProgress,
          isSeries || isClearingToUnwatched || dateStarted !== undefined
            ? resolvedDateStarted
            : undefined,
          resolvedQueueOrder
        );
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Couldn't save status (${err.message}). Reverted.`
            : "Couldn't save status. Reverted.",
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  // Guarded status transition: enforces To-Watch AND downloaded prerequisites + warns on watch-order skips
  const handleStatusChange = useCallback(
    async (
      item: CatalogItem,
      nextStatus: WatchStatus,
      dateWatched?: string,
      progress?: number,
      dateStarted?: string
    ) => {
      if (item.status === nextStatus) return;

      // Enforce: can only move into Watching if item is in To-Watch AND downloaded
      if (nextStatus === 'Watching') {
        if (item.status !== 'To-Watch') {
          pushToast(`Add "${item.title}" to To-Watch before starting to watch.`, 'info');
          return;
        }
        if (!isItemDownloaded(item)) {
          pushToast(
            `Download "${item.title}" (or at least one episode) before starting to watch.`,
            'info',
            {
              actionLabel: 'Download & Watch',
              onAction: () => {
                const latest = itemsRef.current.find((entry) => entry.id === item.id);
                if (!latest) return;
                const downloadedVersion: CatalogItem = { ...latest, downloaded: 'All' };
                const skipped = getEarlierUnwatched(downloadedVersion, itemsRef.current);
                if (isSheetsConfigured()) {
                  syncFieldUpdate(latest.tab, latest.sheetRow, 'downloaded', 'All')
                    .then(() => setSyncState('synced'))
                    .catch(() => setSyncState('offline'));
                }
                if (skipped.length > 0) {
                  setItems((curr) => {
                    const next = curr.map((e) =>
                      e.id === latest.id ? downloadedVersion : e
                    );
                    persistLocal(next, wishlist, listNames, snapshotSource);
                    return next;
                  });
                  setOrderWarning({
                    item: downloadedVersion,
                    targetStatus: 'Watching',
                    earlierUnwatched: skipped,
                    dateWatched,
                    progress,
                    dateStarted,
                  });
                  return;
                }
                const nextRank =
                  itemsRef.current
                    .filter((i) => i.status === 'Watching')
                    .reduce((m, i) => Math.max(m, i.queueOrder || 0), 0) + 1;
                const resolvedStart =
                  dateStarted !== undefined
                    ? dateStarted
                    : latest.format === 'Series' && !latest.dateStarted
                      ? todayIso()
                      : latest.dateStarted || '';
                setItems((curr) => {
                  const next = curr.map((e) =>
                    e.id === latest.id
                      ? {
                          ...downloadedVersion,
                          status: 'Watching' as WatchStatus,
                          dateStarted: resolvedStart,
                          queueOrder: nextRank,
                        }
                      : e
                  );
                  persistLocal(next, wishlist, listNames, snapshotSource);
                  return next;
                });
                pushToast(`Downloaded & started "${latest.title}".`, 'success');
                if (isSheetsConfigured()) {
                  syncStatusUpdate(
                    latest.tab,
                    latest.sheetRow,
                    'Watching',
                    latest.dateWatched,
                    latest.progress,
                    latest.format === 'Series' ? resolvedStart : undefined,
                    nextRank
                  )
                    .then(() => setSyncState('synced'))
                    .catch(() => setSyncState('offline'));
                }
              },
            }
          );
          return;
        }
      }

      // Check watch-order violation when queuing or starting to watch
      if (
        (nextStatus === 'To-Watch' && item.status === 'Unwatched') ||
        (nextStatus === 'Watching' && item.status === 'To-Watch')
      ) {
        const skipped = getEarlierUnwatched(item, items);
        if (skipped.length > 0) {
          setOrderWarning({
            item,
            targetStatus: nextStatus,
            earlierUnwatched: skipped,
            dateWatched,
            progress,
            dateStarted,
          });
          return;
        }
      }

      await commitStatusChange(item, nextStatus, dateWatched, progress, dateStarted);
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, commitStatusChange, pushToast]
  );

  // One-click Download & Watch from DetailDrawer or ToWatchView
  const handleDownloadAndWatch = useCallback(
    async (item: CatalogItem) => {
      if (item.status !== 'To-Watch') {
        pushToast(`Move "${item.title}" to To-Watch first.`, 'info');
        return;
      }
      const downloadedVersion: CatalogItem = isItemDownloaded(item)
        ? item
        : { ...item, downloaded: 'All' };

      if (!isItemDownloaded(item)) {
        const nextWithDl = items.map((e) =>
          e.id === item.id ? downloadedVersion : e
        );
        setItems(nextWithDl);
        persistLocal(nextWithDl, wishlist, listNames, snapshotSource);
        if (isSheetsConfigured()) {
          syncFieldUpdate(item.tab, item.sheetRow, 'downloaded', 'All')
            .then(() => setSyncState('synced'))
            .catch(() => setSyncState('offline'));
        }
      }

      const skipped = getEarlierUnwatched(downloadedVersion, items);
      if (skipped.length > 0) {
        setOrderWarning({
          item: downloadedVersion,
          targetStatus: 'Watching',
          earlierUnwatched: skipped,
        });
        return;
      }

      const prevItems = items;
      const nextRank =
        items
          .filter((i) => i.status === 'Watching')
          .reduce((m, i) => Math.max(m, i.queueOrder || 0), 0) + 1;
      const resolvedStart =
        downloadedVersion.format === 'Series' && !downloadedVersion.dateStarted
          ? todayIso()
          : downloadedVersion.dateStarted || '';

      const updated = items.map((entry) =>
        entry.id === item.id
          ? {
              ...downloadedVersion,
              status: 'Watching' as WatchStatus,
              dateStarted: resolvedStart,
              queueOrder: nextRank,
            }
          : entry
      );
      setItems(updated);
      persistLocal(updated, wishlist, listNames, snapshotSource);
      pushToast(`Downloaded & started "${item.title}".`, 'success');

      if (!isSheetsConfigured()) return;
      try {
        await syncStatusUpdate(
          item.tab,
          item.sheetRow,
          'Watching',
          item.dateWatched,
          item.progress,
          downloadedVersion.format === 'Series' ? resolvedStart : undefined,
          nextRank
        );
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Couldn't start watching (${err.message}). Reverted.`
            : "Couldn't start watching. Reverted.",
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleInspectWarning = useCallback(
    (item: CatalogItem, targetStatus: WatchStatus) => {
      const skipped = getEarlierUnwatched(item, items);
      if (skipped.length === 0) return;
      setOrderWarning({
        item,
        targetStatus,
        earlierUnwatched: skipped,
      });
    },
    [items]
  );

  // Reorder watch order directly within a collection (up/down)
  const handleReorderInList = useCallback(
    async (item: CatalogItem, delta: -1 | 1) => {
      const tabItems = items
        .filter((i) => i.tab === item.tab)
        .sort((a, b) => a.watchOrder - b.watchOrder);
      const idx = tabItems.findIndex((i) => i.id === item.id);
      const nextIdx = idx + delta;
      if (idx === -1 || nextIdx < 0 || nextIdx >= tabItems.length) return;

      const prevItems = items;
      const sortedSheetRows = tabItems.map((i) => i.sheetRow).sort((a, b) => a - b);
      const reordered = [...tabItems];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(nextIdx, 0, moved);

      const updatedTab = reordered.map((entry, i) => ({
        ...entry,
        watchOrder: i + 1,
        slNo: String(i + 1),
        sheetRow: sortedSheetRows[i] ?? entry.sheetRow,
      }));
      const otherItems = items.filter((i) => i.tab !== item.tab);
      const nextItems = [...otherItems, ...updatedTab];

      setItems(nextItems);
      persistLocal(nextItems, wishlist, listNames, snapshotSource);

      if (!isSheetsConfigured()) return;

      try {
        await syncReorderTitle(item.tab, item.sheetRow, nextIdx + 1);
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Reorder failed (${err.message}). Reverted.`
            : 'Reorder failed. Reverted.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  // Reorder local precedence inside To-Watch or Watching
  const handleReorderQueue = useCallback(
    async (_targetStatus: 'To-Watch' | 'Watching', orderedIds: string[]) => {
      const prevItems = items;
      const rankMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => rankMap.set(id, idx + 1));

      const changed: Array<{ tab: FranchiseId; sheetRow: number; rank: number }> = [];
      const updated = items.map((entry) => {
        const nextRank = rankMap.get(entry.id);
        if (nextRank !== undefined) {
          if ((entry.queueOrder || 0) !== nextRank) {
            changed.push({ tab: entry.tab, sheetRow: entry.sheetRow, rank: nextRank });
          }
          return { ...entry, queueOrder: nextRank };
        }
        return entry;
      });

      setItems(updated);
      persistLocal(updated, wishlist, listNames, snapshotSource);

      if (!isSheetsConfigured() || changed.length === 0) return;

      try {
        await Promise.all(
          changed.map((c) => syncFieldUpdate(c.tab, c.sheetRow, 'queueOrder', c.rank))
        );
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Couldn't save queue order (${err.message}). Reverted.`
            : "Couldn't save queue order. Reverted.",
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  // Optimistic field update with rollback toast
  const handleFieldChange = useCallback(
    async (
      item: CatalogItem,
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
    ) => {
      if (
        field === 'downloaded' &&
        item.status === 'Watching' &&
        String(value || '').trim() === ''
      ) {
        pushToast(
          'Mark Watched or move back to To-Watch before clearing the offline copy.',
          'info'
        );
        return;
      }

      const prevItems = items;
      const updated = items.map((entry) =>
        entry.id === item.id ? { ...entry, [field]: value } : entry
      );

      setItems(updated);
      persistLocal(updated, wishlist, listNames, snapshotSource);

      if (!isSheetsConfigured()) {
        if (field === 'notes') pushToast('Notes saved locally.', 'success');
        if (field === 'downloaded') {
          pushToast(value ? `Updated download status for "${item.title}".` : `Cleared download status for "${item.title}".`, 'success');
        }
        return;
      }

      try {
        await syncFieldUpdate(item.tab, item.sheetRow, field, value);
        setSyncState('synced');
        if (field === 'notes') pushToast('Notes saved to Sheet.', 'success');
        if (field === 'downloaded') {
          pushToast(value ? `Saved download status for "${item.title}".` : `Cleared download status for "${item.title}".`, 'success');
        }
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Couldn't save ${field} (${err.message}). Reverted.`
            : `Couldn't save ${field}. Reverted.`,
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleQuickToggleDownload = useCallback(
    (item: CatalogItem) => {
      const current = parseDownloaded(item.downloaded, item.format, item.details);
      const nextValue = current.state === 'all' ? '' : 'All';
      handleFieldChange(item, 'downloaded', nextValue);
    },
    [handleFieldChange]
  );

  const handleIncrementEpisode = useCallback(
    (item: CatalogItem) => {
      if (item.format !== 'Series') return;
      const parsed = parseDetails(item.details, item.format);
      if (parsed.episodeCount <= 0) return;
      const nextEp = Math.min(parsed.episodeCount, (item.progress || 0) + 1);
      if (nextEp >= parsed.episodeCount && item.status !== 'Watched') {
        commitStatusChange(
          item,
          'Watched',
          item.dateWatched || todayIso(),
          nextEp,
          item.dateStarted || ''
        );
      } else {
        handleFieldChange(item, 'progress', nextEp);
        pushToast(`${item.title}: Ep ${nextEp}/${parsed.episodeCount}`, 'success');
      }
    },
    [commitStatusChange, handleFieldChange, pushToast]
  );

  // Reorder collections display order locally
  const handleReorderLists = useCallback(
    (nextOrder: string[]) => {
      setListNames(nextOrder);
      saveListOrder(nextOrder);
      persistLocal(items, wishlist, nextOrder, snapshotSource);
      pushToast('Updated collection order.', 'success');
    },
    [items, wishlist, snapshotSource, persistLocal, pushToast]
  );

  // Update collection label/tagline/accent or rename it
  const handleUpdateList = useCallback(
    async (oldId: string, next: { name: string; tagline: string; accent: string }) => {
      const targetId = next.name.trim();
      if (!targetId) return;
      const isRename = targetId !== oldId;
      if (isRename && listNames.some((n) => n.toLowerCase() === targetId.toLowerCase())) {
        pushToast(`A collection named "${targetId}" already exists.`, 'error');
        return;
      }

      const prevItems = items;
      const prevLists = listNames;
      const prevMeta = customLists;

      const nextMeta: Record<string, CustomListMeta> = { ...customLists };
      if (isRename) delete nextMeta[oldId];
      nextMeta[targetId] = {
        id: targetId,
        label: targetId,
        tagline: next.tagline.trim() || `Personal ${targetId} programme, ordered chronologically.`,
        accent: next.accent || '#E29E48',
      };

      const nextLists = listNames.map((n) => (n === oldId ? targetId : n));
      const nextItems = isRename
        ? items.map((entry) =>
            entry.tab === oldId
              ? { ...entry, tab: targetId, id: `${targetId}-${entry.sheetRow}` }
              : entry
          )
        : items;

      setCustomLists(nextMeta);
      saveCustomListsMeta(nextMeta);
      setListNames(nextLists);
      saveListOrder(nextLists);
      if (isRename) {
        setItems(nextItems);
        if (selectedItemId && selectedItemId.startsWith(`${oldId}-`)) {
          setSelectedItemId(selectedItemId.replace(`${oldId}-`, `${targetId}-`));
        }
        if (route.page === 'franchise' && route.franchise === oldId) {
          setRoute({ page: 'franchise', franchise: targetId });
        }
      }
      persistLocal(nextItems, wishlist, nextLists, snapshotSource);
      pushToast(isRename ? `Renamed "${oldId}" to "${targetId}".` : `Updated "${targetId}".`, 'success');

      if (!isRename || !isSheetsConfigured()) return;

      try {
        await syncRenameList(oldId, targetId);
        setSyncState('synced');
      } catch (err) {
        setCustomLists(prevMeta);
        saveCustomListsMeta(prevMeta);
        setListNames(prevLists);
        saveListOrder(prevLists);
        setItems(prevItems);
        persistLocal(prevItems, wishlist, prevLists, snapshotSource);
        pushToast(
          err instanceof Error ? `Rename failed (${err.message}). Reverted.` : 'Rename failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, customLists, snapshotSource, selectedItemId, route, persistLocal, pushToast]
  );

  // Delete an empty collection
  const handleDeleteList = useCallback(
    async (id: string) => {
      const count = items.filter((i) => i.tab === id).length;
      if (count > 0) {
        pushToast(`Move or delete the ${count} titles in "${id}" before removing it.`, 'error');
        return;
      }

      const prevLists = listNames;
      const prevMeta = customLists;
      const nextLists = listNames.filter((n) => n !== id);
      const nextMeta = { ...customLists };
      delete nextMeta[id];

      setListNames(nextLists);
      saveListOrder(nextLists);
      setCustomLists(nextMeta);
      saveCustomListsMeta(nextMeta);
      if (route.page === 'franchise' && route.franchise === id) {
        setRoute({ page: 'home' });
      }
      persistLocal(items, wishlist, nextLists, snapshotSource);
      pushToast(`Deleted empty collection "${id}".`, 'info');

      if (!isSheetsConfigured()) return;

      try {
        await syncDeleteList(id);
        setSyncState('synced');
      } catch (err) {
        setListNames(prevLists);
        saveListOrder(prevLists);
        setCustomLists(prevMeta);
        saveCustomListsMeta(prevMeta);
        persistLocal(items, wishlist, prevLists, snapshotSource);
        pushToast(
          err instanceof Error ? `Delete list failed (${err.message}). Reverted.` : 'Delete list failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, customLists, route, snapshotSource, persistLocal, pushToast]
  );

  // Batch actions for multi-select inside Library & Collections
  const handleBatchDownload = useCallback(
    async (ids: string[], downloadedValue: string) => {
      const idSet = new Set(ids);
      const isClearing = String(downloadedValue || '').trim() === '';
      const rawTargets = items.filter((i) => idSet.has(i.id));
      const targets = isClearing
        ? rawTargets.filter((i) => i.status !== 'Watching')
        : rawTargets;
      if (targets.length === 0) {
        if (isClearing && rawTargets.some((i) => i.status === 'Watching')) {
          pushToast(
            'Titles in Currently Watching keep their offline copy until Watched or moved back.',
            'info'
          );
        }
        return;
      }
      const targetIdSet = new Set(targets.map((t) => t.id));
      const prevItems = items;
      const nextItems = items.map((entry) =>
        targetIdSet.has(entry.id) ? { ...entry, downloaded: downloadedValue } : entry
      );
      setItems(nextItems);
      persistLocal(nextItems, wishlist, listNames, snapshotSource);
      pushToast(
        downloadedValue
          ? `Marked ${targets.length} ${targets.length === 1 ? 'title' : 'titles'} downloaded.`
          : `Cleared downloads for ${targets.length} ${targets.length === 1 ? 'title' : 'titles'}.`,
        'success'
      );
      if (!isSheetsConfigured()) return;
      try {
        await Promise.all(
          targets.map((t) => syncFieldUpdate(t.tab, t.sheetRow, 'downloaded', downloadedValue))
        );
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error ? `Batch update failed (${err.message}). Reverted.` : 'Batch update failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleBatchQueue = useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      const targets = items.filter((i) => idSet.has(i.id) && i.status === 'Unwatched');
      if (targets.length === 0) {
        pushToast('Only Unwatched titles can be queued in batch.', 'info');
        return;
      }
      const prevItems = items;
      let nextRank = items
        .filter((i) => i.status === 'To-Watch')
        .reduce((m, i) => Math.max(m, i.queueOrder || 0), 0);
      const rankAssign = new Map<string, number>();
      targets.forEach((t) => {
        nextRank += 1;
        rankAssign.set(t.id, nextRank);
      });
      const nextItems = items.map((entry) =>
        rankAssign.has(entry.id)
          ? { ...entry, status: 'To-Watch' as WatchStatus, queueOrder: rankAssign.get(entry.id)! }
          : entry
      );
      setItems(nextItems);
      persistLocal(nextItems, wishlist, listNames, snapshotSource);
      pushToast(`Added ${targets.length} ${targets.length === 1 ? 'title' : 'titles'} to To-Watch.`, 'success');
      if (!isSheetsConfigured()) return;
      try {
        await Promise.all(
          targets.map((t) =>
            syncStatusUpdate(t.tab, t.sheetRow, 'To-Watch', t.dateWatched, t.progress, undefined, rankAssign.get(t.id)!)
          )
        );
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error ? `Batch queue failed (${err.message}). Reverted.` : 'Batch queue failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleBatchWatched = useCallback(
    async (ids: string[]) => {
      const idSet = new Set(ids);
      const targets = items.filter((i) => idSet.has(i.id) && i.status !== 'Watched');
      if (targets.length === 0) return;
      const prevItems = items;
      const today = todayIso();
      const targetMap = new Map<string, { dateWatched: string; progress: number }>();
      targets.forEach((t) => {
        const parsed = parseDetails(t.details, t.format);
        targetMap.set(t.id, {
          dateWatched: t.dateWatched || today,
          progress: t.format === 'Series' && parsed.episodeCount > 0 ? parsed.episodeCount : t.progress,
        });
      });
      const nextItems = items.map((entry) => {
        const patch = targetMap.get(entry.id);
        return patch
          ? { ...entry, status: 'Watched' as WatchStatus, ...patch, queueOrder: 0 }
          : entry;
      });
      setItems(nextItems);
      persistLocal(nextItems, wishlist, listNames, snapshotSource);
      pushToast(`Marked ${targets.length} ${targets.length === 1 ? 'title' : 'titles'} as Watched.`, 'success');
      if (!isSheetsConfigured()) return;
      try {
        await Promise.all(
          targets.map((t) => {
            const patch = targetMap.get(t.id)!;
            return syncStatusUpdate(t.tab, t.sheetRow, 'Watched', patch.dateWatched, patch.progress, undefined, 0);
          })
        );
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error ? `Batch watched failed (${err.message}). Reverted.` : 'Batch watched failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleBatchMove = useCallback(
    async (ids: string[], targetTab: FranchiseId) => {
      const idSet = new Set(ids);
      const targets = items.filter((i) => idSet.has(i.id) && i.tab !== targetTab);
      if (targets.length === 0) return;

      const prevItems = items;
      let working = [...items];
      for (const t of targets) {
        const current = working.find((i) => i.id === t.id);
        if (!current) continue;
        const sourceTab = current.tab;
        const sourceRest = working
          .filter((i) => i.tab === sourceTab && i.id !== current.id)
          .sort((a, b) => a.watchOrder - b.watchOrder)
          .map((e, idx) => ({
            ...e,
            watchOrder: idx + 1,
            slNo: String(idx + 1),
            sheetRow: e.sheetRow > current.sheetRow ? e.sheetRow - 1 : e.sheetRow,
          }));
        const dest = working
          .filter((i) => i.tab === targetTab)
          .sort((a, b) => a.watchOrder - b.watchOrder);
        const others = working.filter((i) => i.tab !== sourceTab && i.tab !== targetTab);
        const nextRow = dest.length > 0 ? Math.max(...dest.map((d) => d.sheetRow)) + 1 : 3;
        const moved: CatalogItem = {
          ...current,
          id: `${targetTab}-b-${current.id}`,
          tab: targetTab,
          sheetRow: nextRow,
          watchOrder: dest.length + 1,
          slNo: String(dest.length + 1),
        };
        working = [...others, ...sourceRest, ...dest, moved];
      }

      setItems(working);
      persistLocal(working, wishlist, listNames, snapshotSource);
      pushToast(`Moved ${targets.length} ${targets.length === 1 ? 'title' : 'titles'} to ${targetTab}.`, 'success');

      if (!isSheetsConfigured()) return;

      try {
        // Move sequentially in descending sheetRow per source tab so row numbers stay valid
        const sortedTargets = [...targets].sort((a, b) => {
          if (a.tab !== b.tab) return a.tab.localeCompare(b.tab);
          return b.sheetRow - a.sheetRow;
        });
        for (const item of sortedTargets) {
          await syncMoveTitle(item.tab, item.sheetRow, targetTab, {
            title: item.title,
            format: item.format,
            details: item.details,
            releaseDate: item.releaseDate,
            duration: item.duration,
            era: item.era,
            notes: item.notes,
            status: item.status,
            rating: item.rating,
            dateStarted: item.dateStarted || '',
            dateWatched: item.dateWatched,
            progress: item.progress,
            downloaded: item.downloaded || '',
            queueOrder: item.queueOrder || 0,
            tags: item.tags || '',
            rewatches: item.rewatches || '',
            seasonLogs: item.seasonLogs || '',
          });
        }
        await refreshFromSheet(true);
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error ? `Batch move failed (${err.message}). Reverted.` : 'Batch move failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast, refreshFromSheet]
  );

  const handleClearWatchedDownloads = useCallback(async () => {
    const watchedDownloaded = items.filter(
      (i) => i.status === 'Watched' && isItemDownloaded(i)
    );
    if (watchedDownloaded.length === 0) {
      pushToast('No watched offline downloads to clear.', 'info');
      return;
    }
    await handleBatchDownload(
      watchedDownloaded.map((i) => i.id),
      ''
    );
  }, [items, handleBatchDownload, pushToast]);

  // Add Title to any list (optionally inserted at a specific position)
  const handleAddTitle = useCallback(
    async (
      tab: FranchiseId,
      payload: Omit<CatalogItem, 'id' | 'tab' | 'sheetRow' | 'watchOrder' | 'slNo'>,
      insertAtIndex?: number
    ) => {
      const prevItems = items;
      const nextListNames = deriveListOrder(items, [...listNames, tab]);
      const tabItems = items
        .filter((i) => i.tab === tab)
        .sort((a, b) => a.watchOrder - b.watchOrder);
      const otherItems = items.filter((i) => i.tab !== tab);

      const resolvedIdx =
        insertAtIndex === undefined || insertAtIndex >= tabItems.length
          ? tabItems.length
          : Math.max(0, insertAtIndex);
      const insertingInMiddle = resolvedIdx < tabItems.length;
      const insertBeforeSheetRow = insertingInMiddle
        ? tabItems[resolvedIdx].sheetRow
        : undefined;

      const nextQueueRank =
        payload.status === 'To-Watch'
          ? items
              .filter((i) => i.status === 'To-Watch')
              .reduce((m, i) => Math.max(m, i.queueOrder || 0), 0) + 1
          : payload.queueOrder || 0;

      const optimistic: CatalogItem = {
        ...payload,
        id: `${tab}-new-${Date.now()}`,
        tab,
        sheetRow:
          insertBeforeSheetRow ??
          (tabItems.length > 0 ? Math.max(...tabItems.map((i) => i.sheetRow)) + 1 : 3),
        watchOrder: resolvedIdx + 1,
        slNo: String(resolvedIdx + 1),
        queueOrder: nextQueueRank,
      };

      const reorderedTab: CatalogItem[] = [
        ...tabItems.slice(0, resolvedIdx),
        optimistic,
        ...tabItems.slice(resolvedIdx),
      ].map((entry, idx) => ({
        ...entry,
        watchOrder: idx + 1,
        slNo: String(idx + 1),
        sheetRow:
          insertingInMiddle && idx > resolvedIdx ? entry.sheetRow + 1 : entry.sheetRow,
      }));

      const nextItems = [...otherItems, ...reorderedTab];
      setItems(nextItems);
      setListNames(nextListNames);
      persistLocal(nextItems, wishlist, nextListNames, snapshotSource);
      pushToast(
        insertingInMiddle
          ? `Added "${payload.title}" at #${resolvedIdx + 1} in ${tab}.`
          : `Added "${payload.title}" to ${tab}.`,
        'success'
      );

      if (!isSheetsConfigured()) return;

      try {
        const res = await syncAddTitle(
          tab,
          { ...payload, queueOrder: nextQueueRank },
          {
            insertBeforeSheetRow,
            position: resolvedIdx + 1,
          }
        );
        if (insertingInMiddle) {
          await refreshFromSheet(true);
        } else {
          const realRow = Number(res.sheetRow) || optimistic.sheetRow;
          const realSl = String(res.slNo || optimistic.slNo);
          const syncedItems = nextItems.map((i) =>
            i.id === optimistic.id
              ? { ...i, id: `${tab}-${realRow}`, sheetRow: realRow, slNo: realSl }
              : i
          );
          setItems(syncedItems);
          persistLocal(syncedItems, wishlist, nextListNames, snapshotSource);
          setSyncState('synced');
        }
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        pushToast(
          err instanceof Error ? `Failed to add title: ${err.message}` : 'Failed to add title.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast, refreshFromSheet]
  );

  // Move an existing title between any two lists (with optional position in target list)
  const handleMoveTitle = useCallback(
    async (item: CatalogItem, targetTab: FranchiseId, insertAtIndex: number) => {
      if (item.tab === targetTab) return;

      const prevItems = items;
      const sourceTab = item.tab;
      const sourceRest = items
        .filter((i) => i.tab === sourceTab && i.id !== item.id)
        .sort((a, b) => a.watchOrder - b.watchOrder)
        .map((entry, idx) => ({
          ...entry,
          watchOrder: idx + 1,
          slNo: String(idx + 1),
          sheetRow: entry.sheetRow > item.sheetRow ? entry.sheetRow - 1 : entry.sheetRow,
        }));

      const destItems = items
        .filter((i) => i.tab === targetTab)
        .sort((a, b) => a.watchOrder - b.watchOrder);
      const otherItems = items.filter((i) => i.tab !== sourceTab && i.tab !== targetTab);

      const resolvedIdx = Math.min(destItems.length, Math.max(0, insertAtIndex));
      const insertingInMiddle = resolvedIdx < destItems.length;
      const insertBeforeSheetRow = insertingInMiddle
        ? destItems[resolvedIdx].sheetRow
        : undefined;

      const movedId = `${targetTab}-moved-${Date.now()}`;
      const movedItem: CatalogItem = {
        ...item,
        id: movedId,
        tab: targetTab,
        sheetRow:
          insertBeforeSheetRow ??
          (destItems.length > 0 ? Math.max(...destItems.map((i) => i.sheetRow)) + 1 : 3),
        watchOrder: resolvedIdx + 1,
        slNo: String(resolvedIdx + 1),
      };

      const updatedDest: CatalogItem[] = [
        ...destItems.slice(0, resolvedIdx),
        movedItem,
        ...destItems.slice(resolvedIdx),
      ].map((entry, idx) => ({
        ...entry,
        watchOrder: idx + 1,
        slNo: String(idx + 1),
        sheetRow:
          insertingInMiddle && idx > resolvedIdx ? entry.sheetRow + 1 : entry.sheetRow,
      }));

      const nextListNames = deriveListOrder(
        [...otherItems, ...sourceRest, ...updatedDest],
        [...listNames, targetTab]
      );
      const nextItems = [...otherItems, ...sourceRest, ...updatedDest];

      setItems(nextItems);
      setListNames(nextListNames);
      setSelectedItemId(movedId);
      persistLocal(nextItems, wishlist, nextListNames, snapshotSource);
      pushToast(`Moved "${item.title}" from ${sourceTab} to ${targetTab}.`, 'success');

      if (!isSheetsConfigured()) return;

      try {
        await syncMoveTitle(
          sourceTab,
          item.sheetRow,
          targetTab,
          {
            title: item.title,
            format: item.format,
            details: item.details,
            releaseDate: item.releaseDate,
            duration: item.duration,
            era: item.era,
            notes: item.notes,
            status: item.status,
            rating: item.rating,
            dateStarted: item.dateStarted || '',
            dateWatched: item.dateWatched,
            progress: item.progress,
            downloaded: item.downloaded || '',
            queueOrder: item.queueOrder || 0,
            tags: item.tags || '',
            rewatches: item.rewatches || '',
            seasonLogs: item.seasonLogs || '',
          },
          { insertBeforeSheetRow, position: resolvedIdx + 1 }
        );
        // Refresh silently so row numbers across both affected sheets match perfectly
        await refreshFromSheet(true);
      } catch (err) {
        setItems(prevItems);
        setSelectedItemId(item.id);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        pushToast(
          err instanceof Error ? `Move failed (${err.message}). Reverted.` : 'Move failed. Reverted.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast, refreshFromSheet]
  );

  // Edit core metadata of an existing title in place (no row reordering)
  const handleUpdateTitleMeta = useCallback(
    async (
      item: CatalogItem,
      patch: Pick<CatalogItem, 'title' | 'format' | 'details' | 'releaseDate' | 'duration' | 'era'>
    ) => {
      const prevItems = items;
      const updated = items.map((entry) =>
        entry.id === item.id ? { ...entry, ...patch } : entry
      );

      setItems(updated);
      persistLocal(updated, wishlist, listNames, snapshotSource);
      pushToast(`Updated "${patch.title}".`, 'success');

      if (!isSheetsConfigured()) return;

      try {
        await syncUpdateTitleMeta(item.tab, item.sheetRow, patch);
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Couldn't save details (${err.message}). Reverted.`
            : "Couldn't save details. Reverted.",
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  // Permanently delete a title and renumber its collection
  const handleDeleteTitle = useCallback(
    async (item: CatalogItem) => {
      const prevItems = items;
      const otherItems = items.filter((i) => i.tab !== item.tab);
      const remainingInTab = items
        .filter((i) => i.tab === item.tab && i.id !== item.id)
        .sort((a, b) => a.watchOrder - b.watchOrder)
        .map((entry, idx) => ({
          ...entry,
          watchOrder: idx + 1,
          slNo: String(idx + 1),
          sheetRow: entry.sheetRow > item.sheetRow ? entry.sheetRow - 1 : entry.sheetRow,
        }));

      const nextItems = [...otherItems, ...remainingInTab];
      setItems(nextItems);
      setSelectedItemId(null);
      persistLocal(nextItems, wishlist, listNames, snapshotSource);
      pushToast(`Deleted "${item.title}" from ${item.tab}.`, 'info');

      if (!isSheetsConfigured()) return;

      try {
        await syncDeleteTitle(item.tab, item.sheetRow);
        setSyncState('synced');
      } catch (err) {
        setItems(prevItems);
        setSelectedItemId(item.id);
        persistLocal(prevItems, wishlist, listNames, snapshotSource);
        setSyncState('offline');
        pushToast(
          err instanceof Error
            ? `Delete failed (${err.message}). Reverted.`
            : 'Delete failed. Reverted.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  // Add to Wishlist
  const handleAddWishlist = useCallback(
    async (payload: Omit<WishlistItem, 'id' | 'sheetRow'>) => {
      const prevWishlist = wishlist;
      const tempRow =
        wishlist.length > 0 ? Math.max(...wishlist.map((w) => w.sheetRow)) + 1 : 3;
      const optimistic: WishlistItem = {
        ...payload,
        id: `wish-${tempRow}-${Date.now()}`,
        sheetRow: tempRow,
      };
      const nextWishlist = [...wishlist, optimistic];
      setWishlist(nextWishlist);
      persistLocal(items, nextWishlist, listNames, snapshotSource);
      pushToast(`Saved "${payload.title}" to Wishlist.`, 'success');

      if (!isSheetsConfigured()) return;

      try {
        const res = await syncAddToWishlist(payload);
        const realRow = Number(res.sheetRow) || tempRow;
        const synced = nextWishlist.map((w) =>
          w.id === optimistic.id ? { ...w, id: `wish-${realRow}`, sheetRow: realRow } : w
        );
        setWishlist(synced);
        persistLocal(items, synced, listNames, snapshotSource);
        setSyncState('synced');
      } catch (err) {
        setWishlist(prevWishlist);
        persistLocal(items, prevWishlist, listNames, snapshotSource);
        pushToast(
          err instanceof Error ? `Wishlist sync failed: ${err.message}` : 'Wishlist sync failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleRemoveWishlist = useCallback(
    async (target: WishlistItem) => {
      const prevWishlist = wishlist;
      const nextWishlist = wishlist.filter((w) => w.id !== target.id);
      setWishlist(nextWishlist);
      persistLocal(items, nextWishlist, listNames, snapshotSource);
      pushToast(`Removed "${target.title}" from Wishlist.`, 'info');

      if (!isSheetsConfigured()) return;

      try {
        await syncRemoveFromWishlist(target.sheetRow);
        setSyncState('synced');
      } catch (err) {
        setWishlist(prevWishlist);
        persistLocal(items, prevWishlist, listNames, snapshotSource);
        pushToast(
          err instanceof Error ? `Remove failed: ${err.message}` : 'Remove failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleUpdateWishlistPriority = useCallback(
    async (target: WishlistItem, priority: WishlistPriority) => {
      const prevWishlist = wishlist;
      const nextWishlist = wishlist.map((w) =>
        w.id === target.id ? { ...w, priority } : w
      );
      setWishlist(nextWishlist);
      persistLocal(items, nextWishlist, listNames, snapshotSource);

      if (!isSheetsConfigured()) return;

      try {
        await syncUpdateWishlistPriority(target.sheetRow, priority);
        setSyncState('synced');
      } catch (err) {
        setWishlist(prevWishlist);
        persistLocal(items, prevWishlist, listNames, snapshotSource);
        pushToast(
          err instanceof Error ? `Priority update failed: ${err.message}` : 'Priority update failed.',
          'error'
        );
      }
    },
    [items, wishlist, listNames, snapshotSource, persistLocal, pushToast]
  );

  const handleRestoreBackup = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const restored = parseJsonBackup(text);
        const nextListNames = deriveListOrder(restored.items, restored.listNames);

        setItems(restored.items);
        setWishlist(restored.wishlist);
        setListNames(nextListNames);
        saveListOrder(nextListNames);
        setCustomLists(restored.customLists);
        saveCustomListsMeta(restored.customLists);
        if (restored.yearlyGoal) {
          handleChangeYearlyGoal(restored.yearlyGoal);
        }
        setSelectedItemId(null);
        persistLocal(restored.items, restored.wishlist, nextListNames, snapshotSource);
        pushToast(
          isSheetsConfigured()
            ? `Restored ${restored.items.length} titles locally (Sheet refresh will reload cloud data).`
            : `Restored ${restored.items.length} titles and ${restored.wishlist.length} wishlist items from backup.`,
          'success'
        );
      } catch (err) {
        pushToast(
          err instanceof Error ? `Restore failed: ${err.message}` : 'Could not read backup file.',
          'error'
        );
      }
    },
    [handleChangeYearlyGoal, persistLocal, pushToast, snapshotSource]
  );

  const handleMoveToFranchise = useCallback(
    async (w: WishlistItem, targetTab: FranchiseId, markWatched: boolean) => {
      await handleAddTitle(targetTab, {
        title: w.title,
        format: w.mediaType === 'tv' ? 'Series' : 'Movie',
        details: 'N/A',
        releaseDate: w.year || 'TBD',
        duration: 'TBD',
        era: '',
        notes: [w.whereToWatch ? `Watch on ${w.whereToWatch}` : '', w.notes]
          .filter(Boolean)
          .join(' — '),
        status: markWatched ? 'Watched' : 'Unwatched',
        rating: 0,
        dateStarted: '',
        dateWatched: markWatched ? todayIso() : '',
        progress: 0,
        tags: '',
        rewatches: '',
        seasonLogs: '',
      });
      await handleRemoveWishlist(w);
    },
    [handleAddTitle, handleRemoveWishlist]
  );

  const openAddTitle = (tab?: FranchiseId) => {
    setAddTitleDefaultTab(
      tab || (route.page === 'franchise' ? route.franchise : listNames[0] || 'MCU')
    );
    setAddTitleOpen(true);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="screening-ambient relative min-h-screen bg-[var(--bg)] text-[var(--text)] transition-colors duration-300">
        <Navbar
          route={route}
          listNames={listNames}
          customLists={customLists}
          onNavigate={handleNavigate}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenAddTitle={() => openAddTitle()}
          onOpenCreateList={() => setCreateListOpen(true)}
          onOpenManageLists={() => setManageListsOpen(true)}
          wishlistCount={wishlist.length}
          toWatchCount={items.filter((i) => i.status === 'To-Watch').length}
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          syncState={syncState}
          onRefresh={() => refreshFromSheet(false)}
        />

        <main
          className={
            route.page === 'home' || route.page === 'franchise'
              ? 'relative min-h-[75vh]'
              : 'relative min-h-[75vh] pt-[76px]'
          }
        >
          {isLoading ? (
            <div
              className={`mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12 ${
                route.page === 'home' || route.page === 'franchise' ? 'pt-28' : 'pt-10'
              }`}
            >
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                {Array.from({ length: 12 }).map((_, i) => (
                  <div
                    key={i}
                    className="skeleton-shimmer aspect-[2/3] w-full rounded-md border border-[var(--border)]"
                  />
                ))}
              </div>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={route.page === 'franchise' ? `franchise-${route.franchise}` : route.page}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              >
                {route.page === 'home' && (
                  <HomeView
                    items={items}
                    wishlist={wishlist}
                    listNames={listNames}
                    customLists={customLists}
                    onSelectItem={(item) => setSelectedItemId(item.id)}
                    onQuickStatus={handleStatusChange}
                    onQuickDownload={handleQuickToggleDownload}
                    onIncrementEpisode={handleIncrementEpisode}
                    onOpenFranchise={(franchise) => handleNavigate({ page: 'franchise', franchise })}
                    onOpenToWatch={() => handleNavigate({ page: 'towatch' })}
                    onOpenCreateList={() => setCreateListOpen(true)}
                    onOpenManageLists={() => setManageListsOpen(true)}
                    onOpenAll={() => handleNavigate({ page: 'all' })}
                    onOpenOffline={() => handleNavigate({ page: 'offline' })}
                    onOpenWishlist={() => handleNavigate({ page: 'wishlist' })}
                    onOpenAddWishlist={() => {
                      handleNavigate({ page: 'wishlist' });
                      setWishlistAddOpen(true);
                    }}
                  />
                )}

                {route.page === 'towatch' && (
                  <ToWatchView
                    items={items}
                    customLists={customLists}
                    onSelectItem={(item) => setSelectedItemId(item.id)}
                    onStatusChange={handleStatusChange}
                    onQuickDownload={handleQuickToggleDownload}
                    onReorderQueue={handleReorderQueue}
                    onInspectWarning={handleInspectWarning}
                    onOpenFranchise={(franchise) => handleNavigate({ page: 'franchise', franchise })}
                    firstListName={listNames[0] || 'MCU'}
                  />
                )}

                {route.page === 'franchise' && (
                  <FranchiseView
                    franchise={route.franchise}
                    listNames={listNames}
                    customLists={customLists}
                    items={items}
                    onSelectList={(id) => handleNavigate({ page: 'franchise', franchise: id })}
                    onOpenCreateList={() => setCreateListOpen(true)}
                    onOpenManageLists={() => setManageListsOpen(true)}
                    onSelectItem={(item) => setSelectedItemId(item.id)}
                    onQuickStatus={handleStatusChange}
                    onQuickDownload={handleQuickToggleDownload}
                    onIncrementEpisode={handleIncrementEpisode}
                    onReorderInList={handleReorderInList}
                    onBatchDownload={handleBatchDownload}
                    onBatchQueue={handleBatchQueue}
                    onBatchWatched={handleBatchWatched}
                    onBatchMove={handleBatchMove}
                    onOpenAddTitle={openAddTitle}
                    searchInputRef={franchiseSearchRef}
                  />
                )}

                {(route.page === 'all' || route.page === 'offline') && (
                  <LibraryView
                    mode={route.page}
                    items={items}
                    listNames={listNames}
                    customLists={customLists}
                    onSelectItem={(item) => setSelectedItemId(item.id)}
                    onQuickStatus={handleStatusChange}
                    onQuickDownload={handleQuickToggleDownload}
                    onIncrementEpisode={handleIncrementEpisode}
                    onBatchDownload={handleBatchDownload}
                    onBatchQueue={handleBatchQueue}
                    onBatchWatched={handleBatchWatched}
                    onBatchMove={handleBatchMove}
                    onClearWatchedDownloads={handleClearWatchedDownloads}
                  />
                )}

                {route.page === 'wishlist' && (
                  <WishlistView
                    wishlist={wishlist}
                    catalogItems={items}
                    listNames={listNames}
                    customLists={customLists}
                    onAddWishlist={handleAddWishlist}
                    onRemoveWishlist={handleRemoveWishlist}
                    onUpdatePriority={handleUpdateWishlistPriority}
                    onMoveToFranchise={handleMoveToFranchise}
                    onOpenCreateList={() => setCreateListOpen(true)}
                    externalAddOpen={wishlistAddOpen}
                    onCloseExternalAdd={() => setWishlistAddOpen(false)}
                  />
                )}

                {route.page === 'stats' && (
                  <StatsView
                    items={items}
                    listNames={listNames}
                    customLists={customLists}
                    yearlyGoal={yearlyGoal}
                    onChangeYearlyGoal={handleChangeYearlyGoal}
                    onSelectItem={(item) => setSelectedItemId(item.id)}
                    onExportJson={() =>
                      downloadJsonBackup({
                        items,
                        wishlist,
                        listNames,
                        customLists,
                        yearlyGoal,
                      })
                    }
                    onExportCsv={() => downloadCsvBackup(items)}
                    onRestoreBackup={handleRestoreBackup}
                    onOpenOffline={() => handleNavigate({ page: 'offline' })}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <Footer
          isDark={isDark}
          onToggleTheme={() => setIsDark((d) => !d)}
          syncState={syncState}
          onRefresh={() => refreshFromSheet(false)}
          onExportJson={() =>
            downloadJsonBackup({ items, wishlist, listNames, customLists, yearlyGoal })
          }
          onExportCsv={() => downloadCsvBackup(items)}
          onRestoreBackup={handleRestoreBackup}
        />

        <OfflineIndicator />

        <DetailDrawer
          item={selectedItem}
          allItems={items}
          listNames={listNames}
          customLists={customLists}
          onClose={() => setSelectedItemId(null)}
          onStatusChange={handleStatusChange}
          onDownloadAndWatch={handleDownloadAndWatch}
          onFieldChange={handleFieldChange}
          onMoveItem={handleMoveTitle}
          onUpdateMeta={handleUpdateTitleMeta}
          onDeleteItem={handleDeleteTitle}
          onJumpToItem={(target) => setSelectedItemId(target.id)}
          onOpenCreateList={() => setCreateListOpen(true)}
          shortcutsDisabled={Boolean(
            orderWarning ||
              commandOpen ||
              addTitleOpen ||
              createListOpen ||
              manageListsOpen
          )}
        />

        <OrderWarningModal
          warning={orderWarning}
          customLists={customLists}
          onCancel={() => setOrderWarning(null)}
          onJumpToItem={(target) => {
            setOrderWarning(null);
            setSelectedItemId(target.id);
          }}
          onOverride={(req) => {
            setOrderWarning(null);
            commitStatusChange(
              req.item,
              req.targetStatus,
              req.dateWatched,
              req.progress,
              req.dateStarted
            );
          }}
        />

        <AddTitleModal
          open={addTitleOpen}
          defaultFranchise={addTitleDefaultTab}
          listNames={listNames}
          customLists={customLists}
          items={items}
          onClose={() => setAddTitleOpen(false)}
          onOpenCreateList={() => setCreateListOpen(true)}
          onSubmit={handleAddTitle}
        />

        <CreateListModal
          open={createListOpen}
          existingNames={listNames}
          onClose={() => setCreateListOpen(false)}
          onCreate={handleCreateList}
        />

        <ManageListsModal
          open={manageListsOpen}
          listNames={listNames}
          items={items}
          customLists={customLists}
          onClose={() => setManageListsOpen(false)}
          onOpenCreateList={() => {
            setManageListsOpen(false);
            setCreateListOpen(true);
          }}
          onReorderLists={handleReorderLists}
          onUpdateList={handleUpdateList}
          onDeleteList={handleDeleteList}
        />

        <CommandPalette
          open={commandOpen}
          items={items}
          listNames={listNames}
          customLists={customLists}
          onClose={() => setCommandOpen(false)}
          onSelectItem={(item) => setSelectedItemId(item.id)}
          onNavigate={handleNavigate}
        />

        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </MotionConfig>
  );
}
