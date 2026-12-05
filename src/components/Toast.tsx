export interface ToastProps {
  readonly message: string | null;
}

export function Toast({ message }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={
        message === null
          ? 'pointer-events-none sr-only'
          : 'pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-surface shadow-lg'
      }
    >
      {message ?? ''}
    </div>
  );
}
