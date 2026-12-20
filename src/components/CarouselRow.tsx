import { ReactNode, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CarouselRowProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function CarouselRow({ title, subtitle, action, children }: CarouselRowProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(300, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * distance, behavior: 'smooth' });
  };

  return (
    <section className="relative">
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
        <div className="mb-5 flex items-end justify-between gap-4 border-b border-[var(--border)] pb-3">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-[1.85rem] font-medium leading-tight tracking-[-0.015em] text-[var(--text)]">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {action}
            <div className="hidden md:flex items-center gap-1">
              <button
                type="button"
                onClick={() => scrollByAmount(-1)}
                aria-label={`Scroll ${title} left`}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByAmount(1)}
                aria-label={`Scroll ${title} right`}
                className="flex h-8 w-8 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text)]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <div
        ref={trackRef}
        className="carousel-track mx-auto max-w-[1440px] gap-4 px-5 pb-2 sm:gap-5 sm:px-8 lg:px-12"
      >
        {children}
      </div>
    </section>
  );
}
