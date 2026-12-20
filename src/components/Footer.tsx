import { useRef } from 'react';
import { Download, Upload } from 'lucide-react';
import { isSheetsConfigured } from '../lib/sheets';
import { hasTmdbKey } from '../lib/tmdb';
import { SyncState } from '../types/cinephile';
import { SyncRefreshButton, ThemeToggleButton } from './ShellControls';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  isDark: boolean;
  onToggleTheme: () => void;
  syncState: SyncState;
  onRefresh: () => void;
  onExportJson?: () => void;
  onExportCsv?: () => void;
  onRestoreBackup?: (file: File) => void;
}

export function Footer({
  isDark,
  onToggleTheme,
  syncState,
  onRefresh,
  onExportJson,
  onExportCsv,
  onRestoreBackup,
}: FooterProps) {
  const liveSheets = isSheetsConfigured();
  const liveTmdb = hasTmdbKey();
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <footer className="mt-24 border-t border-[var(--border)] bg-[var(--bg)] pb-24 lg:pb-12">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-5 py-10 sm:flex-row sm:items-end sm:justify-between sm:px-8 lg:px-12">
        <div className="space-y-1.5">
          <div className="font-display text-2xl font-medium italic text-[var(--text)]">
            Cinephile
          </div>
          <p className="text-sm text-[var(--text-muted)]">
            Personal midnight screening room ·{' '}
            {liveSheets ? 'Synced with Google Sheets' : 'Sample edition catalog'}
            {!liveTmdb ? ' · Configure VITE_TMDB_KEY for live stills' : ''}
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--text-subtle)]">
            <span>Cmd/Ctrl+K Search · / Quick Filter · Data via TMDB API</span>
            {(onExportJson || onExportCsv || onRestoreBackup) && (
              <span className="inline-flex items-center gap-2">
                {onExportJson && (
                  <button
                    type="button"
                    onClick={onExportJson}
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--accent)] hover:underline"
                  >
                    <Download className="h-3 w-3" />
                    JSON
                  </button>
                )}
                {onExportCsv && (
                  <button
                    type="button"
                    onClick={onExportCsv}
                    className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--accent)] hover:underline"
                  >
                    <Download className="h-3 w-3" />
                    CSV
                  </button>
                )}
                {onRestoreBackup && (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onRestoreBackup(file);
                        e.target.value = '';
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--accent)] hover:underline"
                    >
                      <Upload className="h-3 w-3" />
                      Restore
                    </button>
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <PWAInstallButton variant="footer" />
          <ThemeToggleButton isDark={isDark} onToggle={onToggleTheme} />
          <SyncRefreshButton syncState={syncState} onRefresh={onRefresh} />
        </div>
      </div>
    </footer>
  );
}

