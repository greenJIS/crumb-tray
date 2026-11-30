import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generatePuzzle } from './generate.ts';
import type { TierId } from './types.ts';

const TEST_TIMEOUT_MS = 120_000;

function collectEngineSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectEngineSourceFiles(fullPath));
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.test.ts')
    ) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('generator determinism', () => {
  it(
    'produces deep-equal results across repeated calls for the same (tier, n)',
    () => {
      const cases: readonly (readonly [TierId, number])[] = [
        ['easy', 0],
        ['easy', 5],
        ['easy', 2 ** 32 + 5],
        ['medium', 0],
        ['medium', 3],
      ];

      for (const [tier, n] of cases) {
        const first = generatePuzzle(tier, n);
        const second = generatePuzzle(tier, n);
        expect(first).toEqual(second);
      }
    },
    TEST_TIMEOUT_MS,
  );

  it(
    'produces deep-equal results with maxAttempts 50 versus 1000',
    () => {
      let checked = 0;
      for (const tier of ['easy', 'medium'] as const) {
        for (let n = 0; n < 30; n++) {
          const full = generatePuzzle(tier, n, { maxAttempts: 1000 });
          if (full.attempts <= 50) {
            const bounded = generatePuzzle(tier, n, { maxAttempts: 50 });
            expect(bounded).toEqual(full);
            checked++;
            break;
          }
        }
      }
      expect(checked).toBe(2);
    },
    TEST_TIMEOUT_MS,
  );

  it('contains no Math.random, Date, performance.now, or crypto in non-test engine code', () => {
    const engineDir = resolve(process.cwd(), 'src/engine');
    const files = collectEngineSourceFiles(engineDir);
    expect(files.length).toBeGreaterThan(0);

    const bannedPatterns: readonly { label: string; regex: RegExp }[] = [
      { label: 'Math.random', regex: /\bMath\.random\b/ },
      { label: 'Date', regex: /\bDate\b/ },
      { label: 'performance.now', regex: /\bperformance\.now\b/ },
      { label: 'crypto', regex: /\bcrypto\b/ },
    ];

    const violations: string[] = [];
    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      for (const { label, regex } of bannedPatterns) {
        if (regex.test(content)) {
          violations.push(`${file}: contains ${label}`);
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
