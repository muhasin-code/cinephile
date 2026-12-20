import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  ChevronDown,
  HardDriveDownload,
  Home,
  Library,
  ListOrdered,
  Plus,
  Search,
  Settings2,
} from 'lucide-react';
import { CustomListMeta, FranchiseId, RouteView, SyncState } from '../types/cinephile';
import { getListConfig } from '../lib/constants';
import { SyncRefreshButton, ThemeToggleButton } from './ShellControls';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  route: RouteView;
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  onNavigate: (next: RouteView) => void;
  onOpenCommand: () => void;
  onOpenAddTitle: () => void;
  onOpenCreateList: () => void;
  onOpenManageLists: () => void;
  wishlistCount: number;
  toWatchCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  syncState: SyncState;
  onRefresh: () => void;
}

export function Navbar({
  route,
  listNames,
  customLists,
  onNavigate,
  onOpenCommand,
  onOpenAddTitle,
  onOpenCreateList,
  onOpenManageLists,
  wishlistCount,
  toWatchCount,
  isDark,
  onToggleTheme,
  syncState,
  onRefresh,
}: NavbarProps) {
  const [listsMenuOpen, setListsMenuOpen] = useState(false);
  const [navVisible, setNavVisible] = useState(true);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastScrollYRef = useRef(0);

  const routeKey =
    route.page === 'franchise' ? `franchise-${route.franchise}` : route.page;

  // Always reveal the navbar when navigating to a new route
  useEffect(() => {
    setNavVisible(true);
    lastScrollYRef.current = typeof window !== 'undefined' ? Math.max(0, window.scrollY) : 0;
  }, [routeKey]);

  // Hide navbar on scroll down, bring back on scroll up across desktop, tablet & mobile
  useEffect(() => {
    lastScrollYRef.current = Math.max(0, window.scrollY);
    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY);
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;

      // Ignore bottom rubber-band overscroll bounce on touch devices
      if (currentY + winHeight >= docHeight - 4 && currentY > lastScrollYRef.current) {
        lastScrollYRef.current = currentY;
        return;
      }

      if (currentY <= 24) {
        setNavVisible(true);
        lastScrollYRef.current = currentY;
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) < 8) return;

      if (delta > 0 && currentY > 72) {
        setNavVisible(false);
        setListsMenuOpen(false);
      } else if (delta < 0) {
        setNavVisible(true);
      }
      lastScrollYRef.current = currentY;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!listsMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setListsMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setListsMenuOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [listsMenuOpen]);

  const isFranchiseActive = (id: FranchiseId) =>
    route.page === 'franchise' && route.franchise === id;

  return (
    <>
      {/* Midnight Screening Room — floating rounded glass capsule header */}
      <header
        className={`fixed inset-x-0 top-3 z-40 px-3 sm:px-6 lg:px-10 pointer-events-none transition-transform duration-300 ease-out will-change-transform ${
          navVisible ? 'translate-y-0' : '-translate-y-[calc(100%+1.5rem)]'
        }`}
      >
        <div
          className={`mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-4 sm:gap-8 rounded-full border border-[var(--border-strong)]/80 bg-[var(--bg)]/85 px-4 sm:px-6 shadow-lg shadow-black/25 backdrop-blur-md ${
            navVisible ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {/* Zone 1: Single-line warm editorial display wordmark */}
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className="font-display text-2xl font-medium italic tracking-[-0.015em] leading-none text-[var(--text)] whitespace-nowrap shrink-0 transition-colors hover:text-[var(--accent)]"
          >
            Cinephile
          </button>

          {/* Zone 2: 5 concise single-line links (color-only active state, no underlines) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-[13px] font-medium"
          >
            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors ${
                route.page === 'home'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Screening
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'towatch' })}
              className={`inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                route.page === 'towatch'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>Queue</span>
              {toWatchCount > 0 && (
                <span className="font-mono text-[11px] text-[var(--accent)] tabular-nums">
                  {toWatchCount}
                </span>
              )}
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={listsMenuOpen}
                onClick={() => setListsMenuOpen((o) => !o)}
                className={`inline-flex items-center gap-1 py-1 whitespace-nowrap shrink-0 transition-colors ${
                  route.page === 'franchise' || route.page === 'all' || route.page === 'offline'
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }`}
              >
                <span>Collections</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </button>

              {listsMenuOpen && (
                <div
                  role="menu"
                  aria-label="Collections menu"
                  className="absolute top-full left-1/2 mt-3.5 w-64 -translate-x-1/2 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl shadow-black/40"
                >
                  <div className="border-b border-[var(--border)] p-1.5 space-y-0.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onNavigate({ page: 'all' });
                        setListsMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
                        route.page === 'all'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <Library className="h-3.5 w-3.5" />
                      All Titles
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onNavigate({ page: 'offline' });
                        setListsMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium transition-colors ${
                        route.page === 'offline'
                          ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <HardDriveDownload className="h-3.5 w-3.5" />
                      Ready Offline
                    </button>
                  </div>

                  <div className="max-h-72 divide-y divide-[var(--border)] overflow-y-auto py-1">
                    {listNames.map((id, idx) => {
                      const cfg = getListConfig(id, customLists);
                      const active = isFranchiseActive(id);
                      return (
                        <button
                          key={id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onNavigate({ page: 'franchise', franchise: id });
                            setListsMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[13px] transition-colors ${
                            active
                              ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-medium'
                              : 'text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                          }`}
                        >
                          <span className="truncate">{cfg.label}</span>
                          <span className="font-mono text-[10px] text-[var(--text-subtle)] tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-1 border-t border-[var(--border)] p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setListsMenuOpen(false);
                        onOpenCreateList();
                      }}
                      className="flex flex-1 items-center gap-1.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      New List
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setListsMenuOpen(false);
                        onOpenManageLists();
                      }}
                      className="flex items-center gap-1.5 rounded-md px-2.5 py-2 text-left text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)] whitespace-nowrap"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Manage
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'wishlist' })}
              className={`inline-flex items-center gap-1.5 py-1 whitespace-nowrap shrink-0 transition-colors ${
                route.page === 'wishlist'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>Wishlist</span>
              {wishlistCount > 0 && (
                <span className="font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'stats' })}
              className={`py-1 whitespace-nowrap shrink-0 transition-colors ${
                route.page === 'stats'
                  ? 'text-[var(--accent)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              Journal
            </button>
          </nav>

          {/* Zone 3: Search, Theme Toggle, Refresh Sheet, + warm amber Add button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenCommand}
              aria-label="Search titles (Cmd+K)"
              className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)]/70 px-3 sm:px-3.5 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)] whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Search</span>
            </button>

            <ThemeToggleButton isDark={isDark} onToggle={onToggleTheme} compact />
            <SyncRefreshButton syncState={syncState} onRefresh={onRefresh} compact />
            <PWAInstallButton variant="navbar" />

            <button
              type="button"
              onClick={onOpenAddTitle}
              aria-label="Add title"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 sm:px-4 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.2]" />
              <span>Add</span>
            </button>
          </div>
        </div>
      </header>

      {/* Floating rounded mobile & tablet bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className={`fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md rounded-full border border-[var(--border-strong)]/80 bg-[var(--bg)]/90 px-2 shadow-xl shadow-black/30 backdrop-blur-md transition-transform duration-300 ease-out will-change-transform lg:hidden ${
          navVisible ? 'translate-y-0' : 'translate-y-[calc(100%+1.5rem)] pointer-events-none'
        }`}
      >
        <div className="grid grid-cols-5 items-center py-1">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-full text-[10px] font-medium transition-colors ${
              route.page === 'home' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <Home className="h-4 w-4 stroke-[1.8]" />
            <span className="max-w-full truncate px-0.5">Screening</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'towatch' })}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-full px-0.5 text-[10px] font-medium transition-colors ${
              route.page === 'towatch' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <ListOrdered className="h-4 w-4 stroke-[1.8]" />
            <span className="inline-flex max-w-full items-center gap-0.5 truncate">
              <span>Queue</span>
              {toWatchCount > 0 && (
                <span className="font-mono text-[9px] text-[var(--accent)] tabular-nums">
                  {toWatchCount}
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              onNavigate({
                page: 'franchise',
                franchise:
                  route.page === 'franchise'
                    ? route.franchise
                    : listNames[0] || 'MCU',
              })
            }
            className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-full px-0.5 text-[10px] font-medium transition-colors ${
              route.page === 'franchise' || route.page === 'all' || route.page === 'offline'
                ? 'text-[var(--accent)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            <Library className="h-4 w-4 stroke-[1.8]" />
            <span className="max-w-full truncate px-0.5">Collections</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'wishlist' })}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-full text-[10px] font-medium transition-colors ${
              route.page === 'wishlist' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <Bookmark className="h-4 w-4 stroke-[1.8]" />
            <span>Wishlist</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'stats' })}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-full text-[10px] font-medium transition-colors ${
              route.page === 'stats' ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
            }`}
          >
            <BarChart3 className="h-4 w-4 stroke-[1.8]" />
            <span>Journal</span>
          </button>
        </div>
      </nav>
    </>
  );
}
