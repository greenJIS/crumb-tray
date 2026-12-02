import {
  isRecord,
  readEnvelope,
  STORAGE_KEYS,
  writeEnvelope,
} from './envelope.ts';

const TUTORIAL_VERSION = 1;

function parseTutorial(data: unknown): boolean | null {
  if (!isRecord(data)) return null;
  return typeof data.seen === 'boolean' ? data.seen : null;
}

/**
 * Loads whether the tutorial has been seen from localStorage, defaulting to false.
 */
export function loadTutorialSeen(): boolean {
  return (
    readEnvelope(STORAGE_KEYS.tutorial, TUTORIAL_VERSION, parseTutorial) ??
    false
  );
}

/**
 * Persists whether the tutorial has been seen to localStorage.
 */
export function saveTutorialSeen(seen: boolean): void {
  writeEnvelope(STORAGE_KEYS.tutorial, TUTORIAL_VERSION, { seen });
}
