import type { TierId } from '../engine/index.ts';
import { TIER_LABELS } from '../lib/tierLabels.ts';

export interface LoadingScreenProps {
  readonly open?: boolean;
  readonly tier?: TierId | null;
  readonly level?: number | null;
  readonly message?: string;
}

const LOADER_TILES = [
  { colorClass: 'bg-region-0', delay: '0ms' },
  { colorClass: 'bg-region-2', delay: '140ms' },
  { colorClass: 'bg-region-3', delay: '280ms' },
  { colorClass: 'bg-region-4', delay: '420ms' },
] as const;

export function LoadingScreen({
  open = true,
  tier = null,
  level = null,
  message,
}: LoadingScreenProps) {
  const levelLabel =
    tier !== null && tier !== undefined
      ? level !== null && level !== undefined
        ? `${TIER_LABELS[tier]} · #${level + 1}`
        : TIER_LABELS[tier]
      : null;

  const statusText =
    message ??
    (levelLabel !== null ? `Baking ${levelLabel}...` : 'Baking your puzzle...');

  return (
    <div
      data-testid="loading-screen"
      data-open={open}
      aria-hidden={!open}
      className={`fixed inset-0 z-50 flex items-center justify-center bg-surface/95 p-6 text-ink modal-backdrop backdrop-blur-xs ${
        open ? '' : 'pointer-events-none'
      }`}
    >
      <div
        data-open={open}
        className="flex w-full max-w-xs modal-panel flex-col items-center gap-4 rounded-2xl border border-tray-card-border bg-tray-card p-6 text-center shadow-lg"
      >
        <div
          aria-hidden="true"
          className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-tray-rim bg-tray-wood p-2.5 shadow-md"
        >
          {LOADER_TILES.map((tile) => (
            <span
              key={tile.colorClass}
              style={{ animationDelay: tile.delay }}
              className={`size-6 loading-tile rounded-md border border-cocoa-deep/20 shadow-xs ${tile.colorClass}`}
            />
          ))}
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="text-xl font-bold tracking-tight text-ink">
            Crumb Tray
          </p>
          {levelLabel !== null && (
            <span className="rounded-full border border-tray-card-border bg-tray-pill px-3 py-0.5 text-xs font-bold text-ink">
              {levelLabel}
            </span>
          )}
          <p role="status" className="text-sm font-medium text-ink/80">
            {statusText}
          </p>
        </div>
      </div>
    </div>
  );
}
