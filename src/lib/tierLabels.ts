import { type TierId, TIERS } from '../engine/index.ts';

export const TIER_LABELS: Record<TierId, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
  master: 'Master',
};

/**
 * Formats the tray size range for a difficulty tier (e.g., "5x5 to 6x6").
 */
export function sizeRangeText(tier: TierId): string {
  const { minSize, maxSize } = TIERS[tier];
  return `${minSize}x${minSize} to ${maxSize}x${maxSize}`;
}

/**
 * Formats an elapsed duration in milliseconds as m:ss.
 */
export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
