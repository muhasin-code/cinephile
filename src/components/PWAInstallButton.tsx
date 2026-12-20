import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, MoreVertical, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'footer';
}

export function PWAInstallButton({ variant = 'footer' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    if (!guideOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGuideOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  if (isInstalled) {
    return null;
  }

  // Keep top navbar compact: only show in navbar when one-tap install or iOS guide applies
  if (variant === 'navbar' && !isInstallable && !isIOS) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setGuideOpen(true);
  };

  const buttonClass =
    variant === 'navbar'
      ? 'inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 text-xs font-medium text-[var(--accent)] transition-colors hover:border-[var(--accent)] whitespace-nowrap'
      : 'inline-flex h-9 items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={isInstallable ? 'Install Cinephile app' : 'Install Cinephile on phone'}
        title={isInstallable ? 'Install Cinephile as an app' : 'How to install on Android or iOS'}
        className={buttonClass}
      >
        {isInstallable ? (
          <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
        ) : (
          <Smartphone className="h-3.5 w-3.5 text-[var(--accent)]" />
        )}
        <span className={variant === 'navbar' ? 'hidden xl:inline' : undefined}>
          {isInstallable ? 'Install App' : isIOS ? 'Install on iOS' : 'Install App'}
        </span>
      </button>

      {guideOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            onClick={() => setGuideOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-6 text-[var(--text)] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
                    Mobile App Setup
                  </p>
                  <h2
                    id="pwa-install-guide-title"
                    className="mt-1 font-display text-2xl font-medium text-[var(--text)]"
                  >
                    Install Cinephile
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setGuideOpen(false)}
                  aria-label="Close install instructions"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="mt-5 space-y-3 text-sm text-[var(--text-muted)]">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent)]">
                      1
                    </span>
                    <span>
                      Open Cinephile in <strong className="text-[var(--text)]">Safari</strong> and
                      tap the <Share className="mx-1 inline h-3.5 w-3.5 text-[var(--accent)]" />
                      <strong className="text-[var(--text)]">Share</strong> button.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent)]">
                      2
                    </span>
                    <span>
                      Scroll down and tap{' '}
                      <strong className="text-[var(--text)]">Add to Home Screen</strong>.
                    </span>
                  </li>
                </ol>
              ) : (
                <ol className="mt-5 space-y-3 text-sm text-[var(--text-muted)]">
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent)]">
                      1
                    </span>
                    <span>
                      Open the published app link directly in{' '}
                      <strong className="text-[var(--text)]">Chrome for Android</strong> (outside
                      the AI Studio preview frame).
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] font-mono text-[11px] font-semibold text-[var(--accent)]">
                      2
                    </span>
                    <span>
                      Tap <strong className="text-[var(--text)]">Install App</strong> when prompted,
                      or tap Chrome&apos;s{' '}
                      <MoreVertical className="mx-0.5 inline h-3.5 w-3.5 text-[var(--accent)]" />
                      menu → <strong className="text-[var(--text)]">Add to home screen</strong> →{' '}
                      <strong className="text-[var(--text)]">Install</strong>.
                    </span>
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="mt-6 w-full rounded-md bg-[var(--accent)] py-2.5 text-xs font-semibold text-[var(--accent-contrast)] transition-opacity hover:opacity-90"
              >
                Got it
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
