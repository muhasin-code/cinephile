import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import { CatalogItem, CustomListMeta, WatchStatus } from '../types/cinephile';
import { getListConfig } from '../lib/constants';

export interface OrderWarningRequest {
  item: CatalogItem;
  targetStatus: WatchStatus;
  earlierUnwatched: CatalogItem[];
  dateWatched?: string;
  progress?: number;
  dateStarted?: string;
}

interface OrderWarningModalProps {
  warning: OrderWarningRequest | null;
  customLists: Record<string, CustomListMeta>;
  onCancel: () => void;
  onJumpToItem: (item: CatalogItem) => void;
  onOverride: (request: OrderWarningRequest) => void;
}

export function OrderWarningModal({
  warning,
  customLists,
  onCancel,
  onJumpToItem,
  onOverride,
}: OrderWarningModalProps) {
  useEffect(() => {
    if (!warning) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [warning, onCancel]);

  const listCfg = warning ? getListConfig(warning.item.tab, customLists) : null;
  const firstSkipped = warning?.earlierUnwatched[0] || null;

  return (
    <AnimatePresence>
      {warning && listCfg && (
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-warning-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onCancel}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl shadow-black/50"
          >
            <div className="h-[3px] w-full bg-[var(--signal-warn)]" />

            <div className="p-6 sm:p-7">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-1 h-4 w-4 shrink-0 text-[var(--signal-warn)]" />
                  <div>
                    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--signal-warn)]">
                      Watch Order Notice
                    </p>
                    <h2
                      id="order-warning-title"
                      className="mt-1 font-display text-2xl font-medium leading-tight text-[var(--text)]"
                    >
                      Earlier titles skipped
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      Moving{' '}
                      <span className="font-semibold text-[var(--text)]">
                        {warning.item.title}
                      </span>{' '}
                      <span className="font-mono tabular-nums">
                        (#{warning.item.slNo} · {listCfg.shortLabel})
                      </span>{' '}
                      to{' '}
                      <span className="font-semibold text-[var(--text)]">
                        {warning.targetStatus}
                      </span>{' '}
                      leaves{' '}
                      <span className="font-mono font-semibold text-[var(--signal-warn)] tabular-nums">
                        {warning.earlierUnwatched.length}{' '}
                        {warning.earlierUnwatched.length === 1 ? 'earlier entry' : 'earlier entries'}
                      </span>{' '}
                      unwatched.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onCancel}
                  aria-label="Close warning"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-5 max-h-56 divide-y divide-[var(--border)] overflow-y-auto rounded-md border border-[var(--border)] bg-[var(--bg)]">
                {warning.earlierUnwatched.map((prev) => (
                  <button
                    key={prev.id}
                    type="button"
                    onClick={() => onJumpToItem(prev)}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-[var(--surface-elevated)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="w-7 shrink-0 font-mono text-[11px] text-[var(--text-subtle)] tabular-nums">
                        {String(prev.slNo).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-display text-base font-medium leading-tight text-[var(--text)]">
                          {prev.title}
                        </p>
                        <p className="font-mono text-[10px] text-[var(--text-muted)]">
                          {prev.format}
                          {prev.era && prev.era !== 'General' ? ` · ${prev.era}` : ''}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-[var(--text-subtle)]">
                      {prev.status}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={onCancel}
                  className="h-9 rounded-md border border-[var(--border)] px-4 text-xs font-medium text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  Cancel
                </button>

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
                  {firstSkipped && (
                    <button
                      type="button"
                      onClick={() => onJumpToItem(firstSkipped)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg)] px-4 text-xs font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-elevated)]"
                    >
                      Open #{firstSkipped.slNo}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {warning.item.status === warning.targetStatus ? (
                    <button
                      type="button"
                      onClick={onCancel}
                      className="inline-flex h-9 items-center justify-center rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 whitespace-nowrap"
                    >
                      Got it
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOverride(warning)}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90 whitespace-nowrap"
                    >
                      Override &amp; Move
                    </button>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
