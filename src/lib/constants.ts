import type { CSSProperties } from 'react';
import { CustomListMeta, FranchiseConfig, FranchiseId } from '../types/cinephile';

export const FRANCHISE_ORDER: string[] = [
  'MCU',
  'DCU',
  'Star Wars',
  'Hollywood',
  'Korean',
];

export const HERO_FALLBACK_BACKDROP =
  '/src/assets/images/hero_cinema_backdrop_1797688714451.jpg';

// Midnight Screening Room — velvet midnight slates paired with warm tungsten projector amber
export const FRANCHISES: Record<string, FranchiseConfig> = {
  MCU: {
    id: 'MCU',
    label: 'Marvel Cinematic Universe',
    shortLabel: 'MCU',
    wordmark: 'Marvel',
    tagline: 'Phases one through six in chronological screening order.',
    accent: '#E29E48',
    accentContrast: '#0E1117',
    gradientFrom: '#1D2230',
    gradientTo: '#0E1117',
    backdrop: '/src/assets/images/franchise_mcu_1797688714012.jpg',
  },
  DCU: {
    id: 'DCU',
    label: 'DC Universe',
    shortLabel: 'DCU',
    wordmark: 'DC Universe',
    tagline: 'Gothic noir, mythic icons, and late-night chapters.',
    accent: '#E29E48',
    accentContrast: '#0E1117',
    gradientFrom: '#1B2330',
    gradientTo: '#0E1117',
    backdrop: '/src/assets/images/franchise_dcu_1797688714143.jpg',
  },
  'Star Wars': {
    id: 'Star Wars',
    label: 'Star Wars',
    shortLabel: 'Star Wars',
    wordmark: 'Star Wars',
    tagline: 'A galaxy screened from the fall to the rise.',
    accent: '#E29E48',
    accentContrast: '#0E1117',
    gradientFrom: '#261E1B',
    gradientTo: '#0E1117',
    backdrop: '/src/assets/images/franchise_starwars_1797688716673.jpg',
  },
  Hollywood: {
    id: 'Hollywood',
    label: 'Hollywood',
    shortLabel: 'Hollywood',
    wordmark: 'Hollywood',
    tagline: 'Modern auteurs, prestige dramas, and 35mm classics.',
    accent: '#E29E48',
    accentContrast: '#0E1117',
    gradientFrom: '#23211D',
    gradientTo: '#0E1117',
    backdrop: '/src/assets/images/franchise_hollywood_1797688716588.jpg',
  },
  Korean: {
    id: 'Korean',
    label: 'Korean Cinema',
    shortLabel: 'Korean',
    wordmark: 'Korean Cinema',
    tagline: 'Thrillers, slow-burn mysteries, and Seoul dramas.',
    accent: '#E29E48',
    accentContrast: '#0E1117',
    gradientFrom: '#271A21',
    gradientTo: '#0E1117',
    backdrop: '/src/assets/images/franchise_korean_1797688716847.jpg',
  },
};

export const LIST_ACCENT_SWATCHES = [
  { hex: '#E29E48', name: 'Tungsten Amber' },
  { hex: '#DF665D', name: 'Darkroom Ruby' },
  { hex: '#5FB38A', name: 'Exit Sage' },
  { hex: '#6BA7D6', name: 'Moonlight Blue' },
  { hex: '#A48CC4', name: 'Velvet Plum' },
  { hex: '#9BA4B5', name: 'Silver Nitrate' },
];

export const SUGGESTED_LISTS: Array<{ name: string; tagline: string; accent: string }> = [
  { name: 'Malayalam', tagline: 'Mollywood classics, indie gems, and new wave cinema.', accent: '#E29E48' },
  { name: 'Tamil', tagline: 'Kollywood epics, thrillers, and auteur drama.', accent: '#E29E48' },
  { name: 'Hindi', tagline: 'Bollywood favorites and parallel Indian cinema.', accent: '#E29E48' },
  { name: 'Telugu', tagline: 'Tollywood blockbusters and acclaimed dramas.', accent: '#E29E48' },
  { name: 'Kannada', tagline: 'Sandalwood hits and standout storytelling.', accent: '#E29E48' },
  { name: 'Japanese', tagline: 'Cinema from Tokyo masters, neo-noir, and classics.', accent: '#E29E48' },
  { name: 'Anime', tagline: 'Animated features and seasonal series.', accent: '#E29E48' },
  { name: 'European', tagline: 'French, Italian, Nordic, and festival selections.', accent: '#E29E48' },
  { name: 'Documentaries', tagline: 'Non-fiction films and limited docuseries.', accent: '#E29E48' },
];

const FALLBACK_BACKDROPS = [
  '/src/assets/images/hero_cinema_backdrop_1797688714451.jpg',
  '/src/assets/images/franchise_hollywood_1797688716588.jpg',
  '/src/assets/images/franchise_korean_1797688716847.jpg',
  '/src/assets/images/franchise_starwars_1797688716673.jpg',
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = input.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

export function getListConfig(
  id: FranchiseId,
  customMetaMap?: Record<string, CustomListMeta>
): FranchiseConfig {
  const preset = FRANCHISES[id];
  const custom = customMetaMap?.[id];

  if (preset) {
    return {
      ...preset,
      label: custom?.label || preset.label,
      tagline: custom?.tagline || preset.tagline,
    };
  }

  const lower = id.toLowerCase();
  const suggested = SUGGESTED_LISTS.find((s) => s.name.toLowerCase() === lower);
  const h = hashString(id);

  return {
    id,
    label: custom?.label || id,
    shortLabel: id,
    wordmark: id,
    tagline:
      custom?.tagline ||
      suggested?.tagline ||
      `Personal ${id} programme, ordered chronologically.`,
    accent: custom?.accent || '#E29E48',
    accentContrast: '#0E1117',
    gradientFrom: '#1D2432',
    gradientTo: '#0E1117',
    backdrop: FALLBACK_BACKDROPS[h % FALLBACK_BACKDROPS.length],
    isCustom: true,
  };
}

export function getListThemeStyle(_config: FranchiseConfig): CSSProperties {
  return {} as CSSProperties;
}

export const STATUS_OPTIONS = ['All', 'Unwatched', 'To-Watch', 'Watching', 'Watched'] as const;
export const FORMAT_OPTIONS = ['All', 'Movie', 'Series', 'Short', 'Special'] as const;

export const TAG_PRESETS = [
  'Theatre',
  'Comfort',
  'Masterpiece',
  'With Friends',
  'Festival',
  'Rewatchable',
  'Late Night',
  'Classic',
] as const;

export const YEARLY_GOAL_STORAGE_KEY = 'cinephile_yearly_goal_v1';
export const LIST_ORDER_STORAGE_KEY = 'cinephile_list_order_v1';
