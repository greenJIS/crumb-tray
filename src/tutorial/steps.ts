export type TutorialInput = {
  action: 'cookie' | 'crumb';
  cell: number;
};

export interface TutorialStep {
  id: number;
  text: string;
  wrongCell: string;
  wrongGesture: string;
  allow: TutorialInput | null;
}

const WRONG_CELL = 'Not there. Try the highlighted cell.';
const WRONG_GESTURE =
  'Right cell, other gesture. Double-tap or hold for a cookie, tap for a crumb.';
const DONE_BLOCKED = 'Tap Done to finish.';

export const TUTORIAL_STEPS: readonly TutorialStep[] = [
  {
    id: 1,
    text: 'Region C is one cell. Double-tap or hold it to place a cookie.',
    wrongCell: WRONG_CELL,
    wrongGesture: WRONG_GESTURE,
    allow: { action: 'cookie', cell: 8 },
  },
  {
    id: 2,
    text: 'One cookie per column. Tap the cell below it to crumb it.',
    wrongCell: WRONG_CELL,
    wrongGesture: WRONG_GESTURE,
    allow: { action: 'crumb', cell: 12 },
  },
  {
    id: 3,
    text: 'Cookies never touch, even diagonally. Tap this neighbour.',
    wrongCell: WRONG_CELL,
    wrongGesture: WRONG_GESTURE,
    allow: { action: 'crumb', cell: 13 },
  },
  {
    id: 4,
    text: 'Region D has one spot left. Place a cookie.',
    wrongCell: WRONG_CELL,
    wrongGesture: WRONG_GESTURE,
    allow: { action: 'cookie', cell: 14 },
  },
  {
    id: 5,
    text: 'Row 1: cell 5 touches cookie 8, cell 6 shares a column with 14.',
    wrongCell: WRONG_CELL,
    wrongGesture: WRONG_GESTURE,
    allow: { action: 'cookie', cell: 7 },
  },
  {
    id: 6,
    text: 'One cell left in row 0. Place the last cookie.',
    wrongCell: WRONG_CELL,
    wrongGesture: WRONG_GESTURE,
    allow: { action: 'cookie', cell: 1 },
  },
  {
    id: 7,
    text: 'Solved. In a real game the Hint button shows the next move. Tap Done.',
    wrongCell: DONE_BLOCKED,
    wrongGesture: DONE_BLOCKED,
    allow: null,
  },
];

/**
 * Classifies a player input against the current tutorial step.
 */
export function checkInput(
  step: TutorialStep,
  input: TutorialInput,
): 'allow' | 'wrong-cell' | 'wrong-gesture' {
  if (step.allow === null || input.cell !== step.allow.cell) {
    return 'wrong-cell';
  }
  return input.action === step.allow.action ? 'allow' : 'wrong-gesture';
}
