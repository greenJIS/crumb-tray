let cachedWebGL: boolean | null = null;
let sceneBroken = false;

export function hasWebGL(): boolean {
  if (cachedWebGL !== null) {
    return cachedWebGL;
  }
  if (typeof document === 'undefined') {
    cachedWebGL = false;
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (ctx) {
      ctx.getExtension('WEBGL_lose_context')?.loseContext();
      cachedWebGL = true;
    } else {
      cachedWebGL = false;
    }
  } catch {
    cachedWebGL = false;
  }
  return cachedWebGL;
}

export function isFlatForced(search: string): boolean {
  return new URLSearchParams(search).get('flat') === '1';
}

export function markSceneBroken(): void {
  sceneBroken = true;
}

export function isSceneBroken(): boolean {
  return sceneBroken;
}

export function resetWebglForTests(): void {
  cachedWebGL = null;
  sceneBroken = false;
}
