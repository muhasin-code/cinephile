import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { CustomListMeta } from '../types/cinephile';
import { LIST_ACCENT_SWATCHES, SUGGESTED_LISTS } from '../lib/constants';

interface CreateListModalProps {
  open: boolean;
  existingNames: string[];
  onClose: () => void;
  onCreate: (meta: CustomListMeta) => void;
}

export function CreateListModal({
  open,
  existingNames,
  onClose,
  onCreate,
}: CreateListModalProps) {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [accent, setAccent] = useState(LIST_ACCENT_SWATCHES[0].hex);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setTagline('');
      setAccent(LIST_ACCENT_SWATCHES[0].hex);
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

  const existingLower = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const suggestions = SUGGESTED_LISTS.filter(
    (s) => !existingLower.has(s.name.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim().replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!trimmed) {
      setError('Enter a name for your new collection.');
      return;
    }
    if (trimmed.toLowerCase() === 'wishlist') {
      setError('Wishlist is reserved — pick another name.');
      return;
    }
    if (existingLower.has(trimmed.toLowerCase())) {
      setError(`A list named "${trimmed}" already exists.`);
      return;
    }

    onCreate({
      id: trimmed,
      label: trimmed,
      tagline: tagline.trim() || undefined,
      accent,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Create a new list"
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
            className="relative z-10 w-full max-w-md rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] p-6 shadow-2xl shadow-black/50 sm:p-7"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
              <div>
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--accent)]">
                  Collections
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-medium text-[var(--text)]">
                  New Collection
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
            <p className="mt-3 text-xs text-[var(--text-muted)]">
              Add a language, industry, or curated theme — it creates a new tab in your Google Sheet.
            </p>

            {suggestions.length > 0 && (
              <div className="mt-4">
                <span className="text-xs font-medium text-[var(--text)]">
                  Suggestions
                </span>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {suggestions.map((s) => (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() => {
                        setName(s.name);
                        setTagline(s.tagline);
                        setAccent(s.accent);
                        setError('');
                      }}
                      className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-[11px] text-[var(--text-muted)] transition-colors hover:border-[var(--accent)]/60 hover:text-[var(--text)]"
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="new-list-name"
                  className="text-xs font-medium text-[var(--text)]"
                >
                  Collection Name
                </label>
                <input
                  id="new-list-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError('');
                  }}
                  placeholder="e.g. Malayalam, Tamil, World Cinema"
                  autoFocus
                  className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                />
                {error && (
                  <p className="mt-1.5 text-xs text-[var(--signal-danger)]">{error}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="new-list-tagline"
                  className="text-xs font-medium text-[var(--text)]"
                >
                  Note <span className="font-normal text-[var(--text-subtle)]">(optional)</span>
                </label>
                <input
                  id="new-list-tagline"
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Mollywood classics and new wave dramas."
                  className="mt-1.5 h-9 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-3 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <span className="text-xs font-medium text-[var(--text)]">
                  Accent Tone
                </span>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {LIST_ACCENT_SWATCHES.map((swatch) => {
                    const active = accent.toLowerCase() === swatch.hex.toLowerCase();
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setAccent(swatch.hex)}
                        aria-label={swatch.name}
                        title={swatch.name}
                        className={`h-7 w-7 rounded-md border transition-all ${
                          active
                            ? 'border-[var(--text)] ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]'
                            : 'border-[var(--border)] opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[var(--border)] pt-4">
                <button
                  type="button"
                  onClick={onClose}
                  className="h-9 rounded-md border border-[var(--border)] px-4 text-xs font-medium text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 rounded-md bg-[var(--accent)] px-5 text-xs font-semibold text-[var(--accent-contrast)] hover:opacity-90"
                >
                  Create
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
