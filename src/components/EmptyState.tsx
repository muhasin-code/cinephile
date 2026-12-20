import { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)]/70 px-6 py-16 text-center">
      <svg
        width="44"
        height="44"
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
        className="mb-4 text-[var(--text-subtle)]"
      >
        <rect x="4" y="10" width="36" height="24" rx="3" stroke="currentColor" strokeWidth="1.4" />
        <line x1="4" y1="16" x2="40" y2="16" stroke="currentColor" strokeWidth="1" opacity="0.5" />
        <line x1="4" y1="28" x2="40" y2="28" stroke="currentColor" strokeWidth="1" opacity="0.5" />
        <path d="M19.5 18.5L26 22L19.5 25.5V18.5Z" fill="var(--accent)" />
      </svg>
      <h3 className="font-display text-2xl font-medium tracking-[-0.01em] text-[var(--text)]">
        {title}
      </h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">
        {description}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
