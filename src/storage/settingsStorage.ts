import {
  DEFAULT_SETTINGS,
  type GraphicsQuality,
  type PlacementMode,
  type Settings,
  type ThemeMode,
} from '../game/settings.ts';
import {
  isRecord,
  readEnvelope,
  STORAGE_KEYS,
  writeEnvelope,
} from './envelope.ts';

const SETTINGS_VERSION = 1;

function isPlacementMode(value: unknown): value is PlacementMode {
  return value === 'double' || value === 'long' || value === 'both';
}

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

function isGraphicsQuality(value: unknown): value is GraphicsQuality {
  return value === 'high' || value === 'low';
}

function parseVolume(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_SETTINGS.volume;
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

function parseSettings(data: unknown): Settings | null {
  if (!isRecord(data)) return null;

  return {
    placementMode: isPlacementMode(data.placementMode)
      ? data.placementMode
      : DEFAULT_SETTINGS.placementMode,
    autoCrumbs:
      typeof data.autoCrumbs === 'boolean'
        ? data.autoCrumbs
        : DEFAULT_SETTINGS.autoCrumbs,
    autoCrumbsRegion:
      typeof data.autoCrumbsRegion === 'boolean'
        ? data.autoCrumbsRegion
        : DEFAULT_SETTINGS.autoCrumbsRegion,
    showConflicts:
      typeof data.showConflicts === 'boolean'
        ? data.showConflicts
        : DEFAULT_SETTINGS.showConflicts,
    showTimer:
      typeof data.showTimer === 'boolean'
        ? data.showTimer
        : DEFAULT_SETTINGS.showTimer,
    colourblindPatterns:
      typeof data.colourblindPatterns === 'boolean'
        ? data.colourblindPatterns
        : DEFAULT_SETTINGS.colourblindPatterns,
    theme: isThemeMode(data.theme) ? data.theme : DEFAULT_SETTINGS.theme,
    graphicsQuality: isGraphicsQuality(data.graphicsQuality)
      ? data.graphicsQuality
      : DEFAULT_SETTINGS.graphicsQuality,
    sound:
      typeof data.sound === 'boolean' ? data.sound : DEFAULT_SETTINGS.sound,
    volume: parseVolume(data.volume),
    vibration:
      typeof data.vibration === 'boolean'
        ? data.vibration
        : DEFAULT_SETTINGS.vibration,
  };
}

/**
 * Loads settings from localStorage, falling back field by field to defaults.
 */
export function loadSettings(): Settings {
  return (
    readEnvelope(STORAGE_KEYS.settings, SETTINGS_VERSION, parseSettings) ?? {
      ...DEFAULT_SETTINGS,
    }
  );
}

/**
 * Persists user settings to localStorage.
 */
export function saveSettings(settings: Settings): void {
  writeEnvelope(STORAGE_KEYS.settings, SETTINGS_VERSION, settings);
}
