function parseHex(hex: string): [number, number, number] {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const r = Number.parseInt(hex.slice(1, 3), 16);
  const g = Number.parseInt(hex.slice(3, 5), 16);
  const b = Number.parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

function linearize(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(a: string, b: string): number {
  const lumA = relativeLuminance(a);
  const lumB = relativeLuminance(b);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function compositeHex(fg: string, bg: string, alpha: number): string {
  const [fr, fgG, fb] = parseHex(fg);
  const [br, bgG, bb] = parseHex(bg);
  const blend = (f: number, b: number) =>
    Math.round(f * alpha + b * (1 - alpha))
      .toString(16)
      .padStart(2, '0');
  return `#${blend(fr, br)}${blend(fgG, bgG)}${blend(fb, bb)}`;
}

export function readTokens(
  css: string,
  prefix = 'color',
): Record<string, string> {
  const tokens: Record<string, string> = {};
  const pattern = new RegExp(
    `--${prefix}-([a-z0-9-]+)\\s*:\\s*(#[0-9a-f]{6})\\b`,
    'gi',
  );
  for (const match of css.matchAll(pattern)) {
    const [, name, hex] = match;
    if (name && hex) {
      tokens[name] = hex.toLowerCase();
    }
  }
  return tokens;
}
