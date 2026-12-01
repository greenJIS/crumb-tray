export interface HeartsProps {
  readonly lives: number;
  readonly max: number;
}

export function Hearts({ lives, max }: HeartsProps) {
  return (
    <div
      role="img"
      aria-label={`Lives: ${lives} of ${max}`}
      className="flex items-center gap-1"
    >
      {Array.from({ length: max }, (_, index) => {
        const filled = index < lives;
        return (
          <svg
            key={index}
            aria-hidden="true"
            data-filled={filled ? 'true' : 'false'}
            viewBox="0 0 24 24"
            className={`size-5 ${
              filled
                ? 'fill-rose-500 text-rose-500'
                : 'fill-transparent text-cocoa/30'
            }`}
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12Z"
            />
          </svg>
        );
      })}
    </div>
  );
}
