import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CatalogItem, CustomListMeta } from '../types/cinephile';
import { getListConfig, LIST_ACCENT_SWATCHES } from '../lib/constants';

interface ManageListsModalProps {
  open: boolean;
  listNames: string[];
  items: CatalogItem[];
  customLists: Record<string, CustomListMeta>;
  onClose: () => void;
  onOpenCreateList: () => void;
  onReorderLists: (nextOrder: string[]) => void;
  onUpdateList: (
    oldId: string,
    next: { name: string; tagline: string; accent: string }
  ) => void;
  onDeleteList: (id: string) => void;
}

export function ManageListsModal({
  open,
  listNames,
  items,
  customLists,
  onClose,
  onOpenCreateList,
  onReorderLists,
  onUpdateList,
  onDeleteList,
}: ManageListsModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftTagline, setDraftTagline] = useState('');
  const [draftAccent, setDraftAccent] = useState(LIST_ACCENT_SWATCHES[0].hex);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      setConfirmDeleteId(null);
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const startEdit = (id: string) => {
    const cfg = getListConfig(id, customLists);
    setEditingId(id);
    setConfirmDeleteId(null);
    setDraftName(id);
    setDraftTagline(customLists[id]?.tagline ?? cfg.tagline);
    setDraftAccent(customLists[id]?.accent || cfg.accent || LIST_ACCENT_SWATCHES[0].hex);
    setError('');
  };

  const handleSave = (oldId: string) => {
    const cleaned = draftName
      .trim()
      .replace(/[\\/?*[\]:]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned) {
      setError('Collection name cannot be empty.');
      return;
    }
    if (cleaned.toLowerCase() === 'wishlist') {
      setError('Wishlist is reserved.');
      return;
    }
    const duplicate = listNames.some(
      (n) => n !== oldId && n.toLowerCase() === cleaned.toLowerCase()
    );
    if (duplicate) {
      setError(`A collection named "${cleaned}" already exists.`);
      return;
    }
    onUpdateList(oldId, {
      name: cleaned,
      tagline: draftTagline.trim(),
      accent: draftAccent,
    });
    setEditingId(null);
    setError('');
  };

  const moveList = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= listNames.length) return;
    const next = [...listNames];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    onReorderLists(next);
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[65] flex items-end justify-center sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Manage collections"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] shadow-2xl shadow-black/50"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-6 py-5">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
                  Collections
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-medium text-[var(--text)]">
                  Manage Lists
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-elevated)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <p className="mb-4 text-xs text-[var(--text-muted)]">
                Reorder how collections appear across your screening room, rename a tab, or remove an empty list.
              </p>

              <div className="divide-y divide-[var(--border)] overflow-hidden rounded-md border border-[var(--border)] bg-[var(--bg)]">
                {listNames.map((id, idx) => {
                  const cfg = getListConfig(id, customLists);
                  const count = items.filter((i) => i.tab === id).length;
                  const isEditing = editingId === id;
                  const isConfirmingDelete = confirmDeleteId === id;

                  return (
                    <div key={id} className="p-3.5">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-3 w-3 shrink-0 rounded-sm border border-white/15"
                          style={{ backgroundColor: cfg.accent }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-[var(--text)]">
                              {id}
                            </span>
                            <span className="font-mono text-[10px] text-[var(--text-subtle)] tabular-nums shrink-0">
                              {count} {count === 1 ? 'title' : 'titles'}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[var(--text-muted)]">
                            {cfg.tagline}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveList(idx, -1)}
                            aria-label={`Move ${id} up`}
                            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === listNames.length - 1}
                            onClick={() => moveList(idx, 1)}
                            aria-label={`Move ${id} down`}
                            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)] disabled:opacity-25"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => (isEditing ? setEditingId(null) : startEdit(id))}
                            aria-label={`Edit ${id}`}
                            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={count > 0 || listNames.length <= 1}
                            onClick={() => {
                              setEditingId(null);
                              setConfirmDeleteId(isConfirmingDelete ? null : id);
                            }}
                            aria-label={`Delete ${id}`}
                            title={
                              count > 0
                                ? 'Move or delete titles in this list first'
                                : listNames.length <= 1
                                  ? 'Cannot delete the last collection'
                                  : `Delete ${id}`
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-sm border border-[var(--border)] text-[var(--text-muted)] hover:border-[var(--signal-danger)] hover:text-[var(--signal-danger)] disabled:opacity-25"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3">
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div>
                              <label className="text-[11px] font-medium text-[var(--text)]">
                                Name
                              </label>
                              <input
                                type="text"
                                value={draftName}
                                onChange={(e) => {
                                  setDraftName(e.target.value);
                                  setError('');
                                }}
                                className="mt-1 h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-medium text-[var(--text)]">
                                Tagline
                              </label>
                              <input
                                type="text"
                                value={draftTagline}
                                onChange={(e) => setDraftTagline(e.target.value)}
                                className="mt-1 h-8 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-1.5">
                              {LIST_ACCENT_SWATCHES.map((swatch) => (
                                <button
                                  key={swatch.hex}
                                  type="button"
                                  onClick={() => setDraftAccent(swatch.hex)}
                                  aria-label={swatch.name}
                                  className={`h-6 w-6 rounded-sm border ${
                                    draftAccent.toLowerCase() === swatch.hex.toLowerCase()
                                      ? 'border-[var(--text)] ring-2 ring-[var(--accent)]'
                                      : 'border-[var(--border)] opacity-75 hover:opacity-100'
                                  }`}
                                  style={{ backgroundColor: swatch.hex }}
                                />
                              ))}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="h-8 rounded-md border border-[var(--border)] px-3 text-xs text-[var(--text-muted)] hover:text-[var(--text)]"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSave(id)}
                                className="h-8 rounded-md bg-[var(--accent)] px-3.5 text-xs font-semibold text-[var(--accent-contrast)]"
                              >
                                Save
                              </button>
                            </div>
                          </div>

                          {error && (
                            <p className="text-[11px] text-[var(--signal-danger)]">{error}</p>
                          )}
                        </div>
                      )}

                      {isConfirmingDelete && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--signal-danger)]/40 bg-[var(--surface)] px-3 py-2 text-xs">
                          <span className="text-[var(--text-muted)]">
                            Delete empty list <strong className="text-[var(--text)]">{id}</strong>?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 rounded-sm border border-[var(--border)] px-2.5 text-[11px] text-[var(--text-muted)]"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteId(null);
                                onDeleteList(id);
                              }}
                              className="h-7 rounded-sm bg-[var(--signal-danger)] px-3 text-[11px] font-semibold text-[#0E1117]"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border)] px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCreateList();
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[var(--border)] px-3.5 text-xs font-medium text-[var(--accent)] hover:border-[var(--accent)]/60"
              >
                <Plus className="h-3.5 w-3.5" />
                New Collection
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-9 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)]"
              >
                Done
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
