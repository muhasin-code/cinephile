import { Cloud, CloudOff, Moon, RefreshCw, Sun } from 'lucide-react';
import { SyncState } from '../types/cinephile';

interface ThemeToggleButtonProps {
  isDark: boolean;
  onToggle: () => void;
  compact?: boolean;
}

export function ThemeToggleButton({
  isDark,
  onToggle,
  compact = false,
}: ThemeToggleButtonProps) {
  const label = isDark ? 'Matinee' : 'Screening Room';
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to Matinee light mode' : 'Switch to Screening Room dark mode'}
      title={label}
      className={`inline-flex h-9 items-center border border-[var(--border)] text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] whitespace-nowrap ${
        compact ? 'rounded-full gap-1.5 bg-[var(--surface)]/70 px-2.5 xl:px-3.5' : 'rounded-md gap-2 bg-[var(--surface)] px-3.5'
      }`}
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-[var(--accent)]" />
      ) : (
        <Moon className="h-3.5 w-3.5" />
      )}
      <span className={compact ? 'hidden xl:inline' : undefined}>{label}</span>
    </button>
  );
}

interface SyncRefreshButtonProps {
  syncState: SyncState;
  onRefresh: () => void;
  compact?: boolean;
}

export function SyncRefreshButton({
  syncState,
  onRefresh,
  compact = false,
}: SyncRefreshButtonProps) {
  const label =
    syncState === 'syncing'
      ? 'Syncing'
      : syncState === 'offline'
        ? 'Offline · Retry'
        : syncState === 'synced'
          ? 'Refresh Sheet'
          : 'Sample Data';

  const ariaLabel =
    syncState === 'syncing'
      ? 'Syncing with Google Sheet'
      : syncState === 'offline'
        ? 'Offline — retry syncing Google Sheet'
        : syncState === 'synced'
          ? 'Refresh Google Sheet'
          : 'Sample data — click to refresh';

  const title =
    syncState === 'sample'
      ? 'Sample catalog active (add VITE_SHEETS_API_URL to sync live)'
      : syncState === 'offline'
        ? 'Offline — showing cached snapshot (click to retry)'
        : syncState === 'syncing'
          ? 'Syncing with Google Sheet…'
          : 'Synced with Google Sheet (click to refresh)';

  return (
    <button
      type="button"
      onClick={onRefresh}
      aria-label={ariaLabel}
      title={title}
      className={`inline-flex h-9 items-center border border-[var(--border)] text-xs font-medium text-[var(--text)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-elevated)] whitespace-nowrap ${
        compact ? 'rounded-full gap-1.5 bg-[var(--surface)]/70 px-2.5 xl:px-3.5' : 'rounded-md gap-2 bg-[var(--surface)] px-3.5'
      }`}
    >
      {syncState === 'syncing' ? (
        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
      ) : syncState === 'offline' ? (
        <CloudOff className="h-3.5 w-3.5 text-[var(--signal-warn)]" />
      ) : (
        <Cloud
          className={`h-3.5 w-3.5 ${
            syncState === 'synced' ? 'text-[var(--signal-watched)]' : 'text-[var(--text-muted)]'
          }`}
        />
      )}
      <span className={compact ? 'hidden xl:inline' : undefined}>{label}</span>
    </button>
  );
}
