import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Search } from 'lucide-react';
import { CatalogItem, CustomListMeta, FranchiseId, RouteView } from '../types/cinephile';
import { getListConfig } from '../lib/constants';
import { parseReleaseYear } from '../lib/parsers';

interface CommandPaletteProps {
  open: boolean;
  items: CatalogItem[];
  listNames: string[];
  customLists: Record<string, CustomListMeta>;
  onClose: () => void;
  onSelectItem: (item: CatalogItem) => void;
  onNavigate: (route: RouteView) => void;
}

export function CommandPalette({
  open,
  items,
  listNames,
  customLists,
  onClose,
  onSelectItem,
  onNavigate,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 10);
    return items
      .filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.tab.toLowerCase().includes(q) ||
          (i.era || '').toLowerCase().includes(q) ||
          (i.tags || '').toLowerCase().includes(q) ||
          i.releaseDate.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => Math.min(matches.length - 1, idx + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => Math.max(0, idx - 1));
      } else if (e.key === 'Enter' && matches[activeIndex]) {
        e.preventDefault();
        onSelectItem(matches[activeIndex]);
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, matches, activeIndex, onClose, onSelectItem]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[12vh]"
          role="dialog"
          aria-modal="true"
          aria-label="Search titles"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-xl overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl shadow-black/50"
          >
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3.5">
              <Search className="h-4 w-4 text-[var(--accent)] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search films, series, eras, or collections…"
                className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none"
              />
              <span className="rounded-sm border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--text-subtle)]">
                ESC
              </span>
            </div>

            {!query && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b border-[var(--border)] bg-[var(--bg)]/60 px-4 py-2.5 text-xs">
                {listNames.map((id: FranchiseId) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onNavigate({ page: 'franchise', franchise: id });
                      onClose();
                    }}
                    className="text-[var(--text-muted)] transition-colors hover:text-[var(--text)]"
                  >
                    {getListConfig(id, customLists).shortLabel}
                  </button>
                ))}
                <span aria-hidden="true" className="text-[var(--border-strong)]">·</span>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ page: 'towatch' });
                    onClose();
                  }}
                  className="font-medium text-[var(--accent)] hover:underline"
                >
                  Queue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ page: 'all' });
                    onClose();
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  All Titles
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ page: 'offline' });
                    onClose();
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Offline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ page: 'wishlist' });
                    onClose();
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Wishlist
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate({ page: 'stats' });
                    onClose();
                  }}
                  className="text-[var(--text-muted)] hover:text-[var(--text)]"
                >
                  Journal
                </button>
              </div>
            )}

            <div className="max-h-80 divide-y divide-[var(--border)] overflow-y-auto">
              {matches.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                  No titles match &ldquo;{query}&rdquo;.
                </div>
              ) : (
                matches.map((item, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onSelectItem(item);
                        onClose();
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                        active ? 'bg-[var(--surface-elevated)]' : 'hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      <span className="w-7 shrink-0 font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
                        {String(item.slNo).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-lg font-medium leading-tight text-[var(--text)]">
                          {item.title}
                        </div>
                        <div className="truncate font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                          {item.tab} · {parseReleaseYear(item.releaseDate).displayYear}
                          {item.format !== 'Movie' ? ` · ${item.format}` : ''}
                        </div>
                      </div>
                      {item.status === 'Watched' ? (
                        <Check className="h-3.5 w-3.5 text-[var(--signal-watched)] shrink-0" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 text-[var(--text-subtle)] shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
