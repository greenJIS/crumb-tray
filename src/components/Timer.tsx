export interface TimerProps {
  readonly ms: number;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function Timer({ ms }: TimerProps) {
  const formatted = formatTime(ms);

  return (
    <span
      aria-label={`Elapsed time ${formatted}`}
      className="font-mono text-sm font-semibold text-cocoa tabular-nums"
    >
      {formatted}
    </span>
  );
}
