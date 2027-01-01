import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Re-computes the documented contrast pairs in DESIGN.md section 2.1 from tokens.css.
const css = readFileSync(join(process.cwd(), 'src', 'ui', 'tokens.css'), 'utf8');

function token(name: string): [number, number, number] {
  const re = new RegExp(`--${name}:\\s*oklch\\(([\\d.]+)\\s+([\\d.]+)\\s+([\\d.]+)\\)`);
  const m = re.exec(css);
  if (!m) throw new Error(`Token --${name} not found in tokens.css`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function oklchToSrgb(L: number, C: number, h: number): [number, number, number] {
  const hr = (h * Math.PI) / 180;
  const a = C * Math.cos(hr);
  const b = C * Math.sin(hr);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [clamp(r), clamp(g), clamp(bl)];
}

function gamma(x: number): number {
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

function luminance(name: string): number {
  const [r, g, b] = oklchToSrgb(...token(name)).map(gamma);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('design tokens', () => {
  it('ships a single dark palette with no light-theme tokens or media queries', () => {
    expect(css).not.toMatch(/prefers-color-scheme:\s*light/);
    expect(css).not.toMatch(/--bg-light|--surface-light/);
    expect(css).toContain('color-scheme: dark');
  });

  it('uses the Signal fonts (Archivo, Bricolage Grotesque, IBM Plex Mono), not the old serif', () => {
    expect(css).toContain("'Archivo Variable'");
    expect(css).toContain("'Bricolage Grotesque Variable'");
    expect(css).toContain("'IBM Plex Mono'");
    expect(css).not.toContain('Lora');
    expect(css).not.toContain('Instrument Sans');
  });

  const textPairs: Array<[string, string, number]> = [
    ['ink', 'bg', 7],
    ['ink', 'surface', 7],
    ['ink-muted', 'surface', 4.5],
    ['ink-muted', 'surface-2', 4.5],
    ['on-primary', 'primary', 4.5],
    ['on-primary', 'primary-hover', 4.5],
    ['primary-text', 'bg', 4.5],
    ['primary-text', 'surface', 4.5],
    ['on-accent', 'accent', 4.5],
    ['success', 'success-soft', 4.5],
    ['danger', 'danger-soft', 4.5],
    ['info', 'info-soft', 4.5],
    ['warning', 'warning-soft', 4.5],
    ['danger', 'surface', 4.5],
    ['success', 'surface', 4.5],
    ['warning', 'surface', 4.5],
    ['companion-face', 'companion-body', 4.5],
  ];

  it.each(textPairs)('%s on %s meets %s:1', (fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });

  const markPairs: Array<[string, string, number]> = [
    ['chart-sleep', 'bg', 3],
    ['chart-nap', 'bg', 3],
    ['chart-rem', 'bg', 3],
    ['chart-alert', 'bg', 3],
    ['primary', 'bg', 3],
    ['focus-ring', 'bg', 3],
  ];

  it.each(markPairs)('%s on %s is visible at %s:1', (fg, bg, min) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(min);
  });
});
