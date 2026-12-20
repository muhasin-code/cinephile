import { useEffect, useState } from 'react';
import { CustomListMeta, FranchiseId, TitleFormat } from '../types/cinephile';
import { getListConfig } from '../lib/constants';
import { parseDetails, parseReleaseYear } from '../lib/parsers';

interface PosterArtProps {
  title: string;
  franchise?: FranchiseId;
  customLists?: Record<string, CustomListMeta>;
  label?: string;
  posterUrl?: string | null;
  releaseDate?: string;
  details?: string;
  format?: TitleFormat;
  className?: string;
  imgClassName?: string;
}

const DARKROOM_GRADIENTS = [
  'linear-gradient(160deg, #252B3B 0%, #11151E 68%, #0B0E14 100%)',
  'linear-gradient(160deg, #2B2125 0%, #16131A 68%, #0D0F14 100%)',
  'linear-gradient(160deg, #1F2A2B 0%, #12171D 68%, #0C0F14 100%)',
  'linear-gradient(160deg, #2B241B 0%, #171514 68%, #0E1014 100%)',
  'linear-gradient(160deg, #232030 0%, #13151F 68%, #0C0E14 100%)',
];

function hashIndex(title: string): number {
  let h = 0;
  for (let i = 0; i < title.length; i++) h = (h * 31 + title.charCodeAt(i)) | 0;
  return Math.abs(h) % DARKROOM_GRADIENTS.length;
}

/**
 * Renders a 2:3 TMDB poster when available, or a moody atmospheric
 * screening-room card with soft tungsten rim lighting and Fraunces typography.
 */
export function PosterArt({
  title,
  franchise,
  customLists,
  label,
  posterUrl,
  releaseDate = '',
  details = '',
  format,
  className = '',
  imgClassName = '',
}: PosterArtProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [posterUrl]);

  const badgeLabel =
    label || (franchise ? getListConfig(franchise, customLists).shortLabel : format || 'Feature');
  const { displayYear } = parseReleaseYear(releaseDate);
  const parsedDetails = parseDetails(details, format);
  const showImage = Boolean(posterUrl && !failed);

  if (showImage) {
    return (
      <img
        src={posterUrl!}
        alt={`${title} poster`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${imgClassName}`}
      />
    );
  }

  const bgGradient = DARKROOM_GRADIENTS[hashIndex(title)];

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-3.5 text-[#EEE9DF] select-none ${imgClassName} ${className}`}
      style={{ background: bgGradient }}
    >
      {/* Soft top projector falloff */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 90% 55% at 50% 0%, rgba(226, 158, 72, 0.14), transparent 70%)',
        }}
      />

      <div className="relative z-10 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.1em] text-[#EEE9DF]/60">
        <span className="truncate">{badgeLabel}</span>
        {displayYear && displayYear !== 'TBD' && (
          <span className="tabular-nums shrink-0">{displayYear.slice(0, 4)}</span>
        )}
      </div>

      <div className="relative z-10 pt-4">
        {parsedDetails.seasonNumber ? (
          <div className="mb-1 font-mono text-[10px] text-[#E29E48] tabular-nums">
            Season {parsedDetails.seasonNumber}
          </div>
        ) : format && format !== 'Movie' ? (
          <div className="mb-1 font-mono text-[10px] text-[#E29E48]">
            {format}
          </div>
        ) : null}

        <div
          className="font-display font-medium leading-[1.04] tracking-[-0.015em] text-[#EEE9DF] break-words"
          style={{
            fontSize:
              title.length > 28
                ? 'clamp(0.95rem, 1.3vw, 1.15rem)'
                : 'clamp(1.18rem, 1.75vw, 1.5rem)',
          }}
        >
          {title}
        </div>
      </div>

      <div className="relative z-10 mt-2 border-t border-[#EEE9DF]/12 pt-1.5 font-mono text-[9px] tracking-[0.06em] text-[#EEE9DF]/50">
        {format || 'Feature'}
      </div>
    </div>
  );
}
