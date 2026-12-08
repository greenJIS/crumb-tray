import type { ActionMode } from '../store/gameStore.ts';
import { SegmentedControl } from './SegmentedControl.tsx';

export interface ActionToggleProps {
  readonly mode: ActionMode;
  readonly onChange: (mode: ActionMode) => void;
}

const MODES: readonly { value: ActionMode; label: string }[] = [
  { value: 'crumb', label: 'Crumb' },
  { value: 'cookie', label: 'Cookie' },
];

export function ActionToggle({ mode, onChange }: ActionToggleProps) {
  return (
    <SegmentedControl
      ariaLabel="Action mode"
      options={MODES}
      value={mode}
      onChange={onChange}
      variant="tray"
      textSizeClass="text-sm"
      className="flex-1"
    />
  );
}
