export const STORAGE_KEYS = {
  settings: 'crumbtray:settings:v1',
  stats: 'crumbtray:stats:v1',
  game: 'crumbtray:game:v1',
  tutorial: 'crumbtray:tutorial:v1',
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isUnknownArray(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

export function isNonNegativeInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

export function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Reads and validates a versioned envelope from localStorage.
 * Records with a mismatched version are ignored and left untouched in storage.
 */
export function readEnvelope<T>(
  key: string,
  version: number,
  parse: (data: unknown) => T | null,
): T | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(key);
  } catch {
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isRecord(parsed)) return null;
  if (parsed.v !== version) return null;
  return parse(parsed.data);
}

/**
 * Serializes and writes a versioned payload to localStorage, ignoring storage errors.
 */
export function writeEnvelope(
  key: string,
  version: number,
  data: unknown,
): void {
  try {
    localStorage.setItem(key, JSON.stringify({ v: version, data }));
  } catch {
    // Ignore quota or restricted-storage failures.
  }
}

/**
 * Removes a stored envelope by key, ignoring storage errors.
 */
export function removeEnvelope(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore restricted-storage failures.
  }
}
