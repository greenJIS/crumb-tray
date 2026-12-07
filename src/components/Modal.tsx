import { type ReactNode, useEffect, useId, useRef } from 'react';

export interface ModalProps {
  readonly title: string;
  readonly open?: boolean;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (el) =>
      !el.hasAttribute('disabled') &&
      el.tabIndex >= 0 &&
      el.closest('[hidden]') === null &&
      el.closest('[aria-hidden="true"]') === null,
  );
}

export function Modal({ title, open = true, onClose, children }: ModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const pointerStartedInsideRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const container = dialogRef.current;
    if (container !== null) {
      const focusables = getFocusableElements(container);
      (focusables[0] ?? container).focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Esc') {
        if (event.repeat) return;
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;
      const current = dialogRef.current;
      if (current === null) return;

      const focusables = getFocusableElements(current);
      if (focusables.length === 0) {
        event.preventDefault();
        current.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (!(active instanceof HTMLElement) || !current.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }

      if (event.shiftKey && (active === first || active === current)) {
        event.preventDefault();
        last.focus();
        return;
      }

      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (opener !== null && opener.isConnected) {
        opener.focus();
      }
    };
  }, [open]);

  return (
    <div
      data-open={open}
      aria-hidden={!open}
      onMouseDown={(event) => {
        pointerStartedInsideRef.current = event.target !== event.currentTarget;
      }}
      onClick={(event) => {
        const startedInside = pointerStartedInsideRef.current;
        pointerStartedInsideRef.current = false;
        if (!open) return;
        if (!startedInside && event.target === event.currentTarget) {
          onCloseRef.current();
        }
      }}
      className={`fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4 modal-backdrop backdrop-blur-sm ${
        open ? '' : 'pointer-events-none'
      }`}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-open={open}
        tabIndex={-1}
        className="max-h-full w-full max-w-md modal-panel overflow-y-auto rounded-2xl border-2 border-ink/20 bg-surface p-6 text-ink shadow-xl focus:outline-none"
      >
        <h2 id={titleId} className="text-xl font-bold text-ink">
          {title}
        </h2>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
