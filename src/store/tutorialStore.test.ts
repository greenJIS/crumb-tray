import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  loadTutorialSeen,
  saveTutorialSeen,
} from '../storage/tutorialStorage.ts';
import {
  resetTutorialStoreForTests,
  useTutorialStore,
} from './tutorialStore.ts';

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  resetTutorialStoreForTests();
});

describe('useTutorialStore', () => {
  it('initializes seen as false when storage is empty and reloads on reset', () => {
    expect(useTutorialStore.getState().seen).toBe(false);

    saveTutorialSeen(true);
    resetTutorialStoreForTests();
    expect(useTutorialStore.getState().seen).toBe(true);
  });

  it('markSeen sets seen to true and persists it', () => {
    useTutorialStore.getState().markSeen();

    expect(useTutorialStore.getState().seen).toBe(true);
    expect(loadTutorialSeen()).toBe(true);
  });

  it('markSeen still sets seen to true when localStorage.setItem throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    expect(() => useTutorialStore.getState().markSeen()).not.toThrow();
    expect(useTutorialStore.getState().seen).toBe(true);
  });
});
