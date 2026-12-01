import { Buffer } from 'node:buffer';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, posix, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const INITIAL_LIMIT_KB = 450;
const SCENE_ESTIMATE_KB = 250;
const SCENE_MARKER = 'WebGLRenderer';
const SCENE_CHUNK_RE = /^TrayScene-.*\.js$/;

const SCRIPT_TAG_RE = /<script\b([^>]*)>/gi;
const LINK_TAG_RE = /<link\b([^>]*)>/gi;
const ATTR_TYPE_MODULE_RE = /\btype\s*=\s*["']module["']/i;
const ATTR_REL_PRELOAD_RE = /\brel\s*=\s*["']modulepreload["']/i;
const ATTR_SRC_RE = /\bsrc\s*=\s*["']([^"']+)["']/i;
const ATTR_HREF_RE = /\bhref\s*=\s*["']([^"']+)["']/i;
const STATIC_IMPORT_RE =
  /\bimport\s*(?:[*a-zA-Z0-9_${},\s]+?\bfrom\s*)?["'](\.{1,2}\/[^"']+)["']/g;

function toBasename(specifier: string): string {
  const clean = specifier.split(/[?#]/, 1)[0] ?? '';
  return posix.basename(clean);
}

/**
 * Returns basenames of the initial JS set reachable from `html`, ignoring lazy mapDeps.
 */
export function initialFiles(
  html: string,
  readFile: (name: string) => string,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  const queue: string[] = [];

  const enqueue = (specifier: string): void => {
    const base = toBasename(specifier);
    if (!base || seen.has(base)) return;
    seen.add(base);
    result.push(base);
    queue.push(base);
  };

  for (const match of html.matchAll(SCRIPT_TAG_RE)) {
    const attrs = match[1] ?? '';
    if (!ATTR_TYPE_MODULE_RE.test(attrs)) continue;
    const src = ATTR_SRC_RE.exec(attrs)?.[1];
    if (src) enqueue(src);
  }

  for (const match of html.matchAll(LINK_TAG_RE)) {
    const attrs = match[1] ?? '';
    if (!ATTR_REL_PRELOAD_RE.test(attrs)) continue;
    const href = ATTR_HREF_RE.exec(attrs)?.[1];
    if (href) enqueue(href);
  }

  for (let i = 0; i < queue.length; i++) {
    const file = queue[i];
    const source = readFile(file);
    for (const match of source.matchAll(STATIC_IMPORT_RE)) {
      const specifier = match[1];
      if (specifier) enqueue(specifier);
    }
  }

  return result;
}

/**
 * Returns level-9 gzipped size in kilobytes (1 kB = 1000 bytes).
 */
export function gzipKb(content: Buffer): number {
  return gzipSync(content, { level: 9 }).byteLength / 1000;
}

function main(): void {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const distDir = resolve(scriptDir, '../dist');
  const assetsDir = resolve(distDir, 'assets');
  const html = readFileSync(resolve(distDir, 'index.html'), 'utf8');

  const files = initialFiles(html, (name) =>
    readFileSync(resolve(assetsDir, name), 'utf8'),
  );
  if (files.length === 0) {
    console.error(
      'Bundle check failed: no initial JS files found in dist/index.html.',
    );
    process.exitCode = 1;
    return;
  }

  let totalKb = 0;
  const markerHits: string[] = [];

  for (const file of files) {
    const buf = readFileSync(resolve(assetsDir, file));
    totalKb += gzipKb(buf);
    if (buf.includes(SCENE_MARKER)) {
      markerHits.push(file);
    }
  }

  console.log(
    `initial JS: ${totalKb.toFixed(2)} kB gzip (${files.join(', ')}) [limit: ${INITIAL_LIMIT_KB} kB]`,
  );

  const sceneFiles = readdirSync(assetsDir).filter((f) =>
    SCENE_CHUNK_RE.test(f),
  );
  if (sceneFiles.length === 0) {
    console.log('scene chunk: not built yet');
  } else {
    for (const sceneFile of sceneFiles) {
      const sceneKb = gzipKb(readFileSync(resolve(assetsDir, sceneFile)));
      console.log(
        `scene chunk (${sceneFile}): ${sceneKb.toFixed(2)} kB gzip [estimate: ${SCENE_ESTIMATE_KB} kB]`,
      );
    }
  }

  const failures: string[] = [];
  if (totalKb > INITIAL_LIMIT_KB) {
    failures.push(
      `initial JS ${totalKb.toFixed(2)} kB exceeds ${INITIAL_LIMIT_KB} kB limit`,
    );
  }
  if (markerHits.length > 0) {
    failures.push(
      `initial JS contains ${SCENE_MARKER} in: ${markerHits.join(', ')}`,
    );
  }

  if (failures.length > 0) {
    for (const msg of failures) {
      console.error(`FAIL: ${msg}`);
    }
    process.exitCode = 1;
  }
}

const entryArg = process.argv[1];
if (
  entryArg !== undefined &&
  pathToFileURL(resolve(entryArg)).href === import.meta.url
) {
  main();
}
