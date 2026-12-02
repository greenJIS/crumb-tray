import { create } from 'zustand';
import {
  loadTutorialSeen,
  saveTutorialSeen,
} from '../storage/tutorialStorage.ts';

export interface TutorialStore {
  seen: boolean;
  markSeen: () => void;
}

export const useTutorialStore = create<TutorialStore>()((set) => ({
  seen: loadTutorialSeen(),
  markSeen: () => {
    set({ seen: true });
    saveTutorialSeen(true);
  },
}));

/**
 * Reloads tutorial store state from localStorage for test isolation.
 */
export function resetTutorialStoreForTests(): void {
  useTutorialStore.setState({ seen: loadTutorialSeen() });
}
