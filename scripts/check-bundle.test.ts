import { Buffer } from 'node:buffer';
import { describe, expect, it } from 'vitest';
import { gzipKb, initialFiles } from './check-bundle.ts';

describe('initialFiles', () => {
  it('collects script module and modulepreload link basenames regardless of VITE_BASE', () => {
    const html = [
      '<!doctype html>',
      '<html>',
      '<head>',
      '<script type="module" src="/crumb-tray/assets/index-A.js"></script>',
      '<link rel="modulepreload" href="/crumb-tray/assets/vendor-B.js">',
      '</head>',
      '</html>',
    ].join('\n');

    const files = initialFiles(html, () => '');
    expect(files).toEqual(['index-A.js', 'vendor-B.js']);
  });

  it('follows static imports once and ignores __vite__mapDeps lazy chunk entries', () => {
    const html =
      '<script type="module" crossorigin src="/crumb-tray/assets/index-A.js"></script>' +
      '<link rel="modulepreload" crossorigin href="/crumb-tray/assets/vendor-B.js">';

    const contents: Record<string, string> = {
      'index-A.js': [
        'import { x as y } from "./vendor-B.js";',
        'import{z}from"./chunk-D.js";',
        'const load = () => import("./TrayScene-C.js");',
        'const deps = __vite__mapDeps(["assets/TrayScene-C.js","assets/vendor-B.js"]);',
        'export { y, z, load, deps };',
      ].join('\n'),
      'vendor-B.js': 'export const x = 1;',
      'chunk-D.js': 'import"./chunk-E.js";export const z = 2;',
      'chunk-E.js': 'export const e = 3;',
      'TrayScene-C.js': 'export const scene = true;',
    };

    const files = initialFiles(html, (name) => contents[name] ?? '');
    expect(files).toEqual([
      'index-A.js',
      'vendor-B.js',
      'chunk-D.js',
      'chunk-E.js',
    ]);
  });
});

describe('gzipKb', () => {
  it('returns compressed size in kilobytes', () => {
    const kb = gzipKb(Buffer.from('a'.repeat(10000)));
    expect(kb).toBeGreaterThan(0);
    expect(kb).toBeLessThan(1);
  });
});
