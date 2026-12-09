import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// semantic の文字色×地の組を WCAG のコントラスト比で検査（端数切り上げなし）
const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
const prim: Record<string, string> = {};
for (const m of css.matchAll(/(--p-[\w-]+):\s*(#[0-9a-fA-F]{6})/g)) prim[m[1]] = m[2];
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const P = (n: string) => prim[n] ?? (() => { throw new Error('missing ' + n); })();

// 2026-12-09 本人の方向修正で「白×青」に改訂（充電イエローを外した）
const light: [string, string, string, number][] = [
  ['本文', '--p-ink-900', '--p-white', 4.5],
  ['二次テキスト', '--p-ink-600', '--p-white', 4.5],
  ['二次テキスト（沈んだ面）', '--p-ink-600', '--p-mist-50', 4.5],
  ['主ボタンの文字（白／青）', '--p-white', '--p-blue-600', 4.5],
  ['青の文字（白地）', '--p-blue-600', '--p-white', 4.5],
  ['青の文字（青の洗い）', '--p-blue-600', '--p-blue-50', 4.5],
  ['青の文字（沈んだ面）', '--p-blue-600', '--p-mist-50', 4.5],
  ['ヒーローの二次文字（青面）', '--p-blue-100', '--p-blue-600', 4.5],
  ['選択中の枠', '--p-blue-600', '--p-white', 3],
  ['強い線', '--p-mist-400', '--p-white', 3],
  ['強い線（沈んだ面）', '--p-mist-400', '--p-mist-50', 3],
  ['正解ボタン', '--p-white', '--p-go-600', 4.5],
  ['正解の文字（洗い）', '--p-go-800', '--p-go-50', 4.5],
  ['不正解の文字', '--p-stop-700', '--p-white', 4.5],
  ['不正解の文字（洗い）', '--p-stop-700', '--p-stop-50', 4.5],
  ['不正解の印', '--p-stop-500', '--p-white', 3],
];
const dark: [string, string, string, number][] = [
  ['本文', '--p-night-100', '--p-night-900', 4.5],
  ['二次テキスト', '--p-night-300', '--p-night-900', 4.5],
  ['二次テキスト（面）', '--p-night-300', '--p-night-800', 4.5],
  ['主ボタンの文字（墨／青）', '--p-night-950', '--p-blue-400', 4.5],
  ['青の文字', '--p-blue-300', '--p-night-900', 4.5],
  ['青の文字（洗い）', '--p-blue-300', '--p-blue-night-wash', 4.5],
  ['ヒーローの文字（白／濃い青）', '--p-white', '--p-blue-800', 4.5],
  ['ヒーローの二次文字', '--p-blue-100', '--p-blue-800', 4.5],
  ['正解の文字（洗い）', '--p-go-300', '--p-go-dark-wash', 4.5],
  ['不正解の文字（洗い）', '--p-stop-300', '--p-stop-dark-wash', 4.5],
  ['強い線', '--p-night-500', '--p-night-900', 3],
];
describe('contrast', () => {
  for (const [name, fg, bg, min] of [...light, ...dark]) {
    it(`${name} ${fg} / ${bg} ≥ ${min}`, () => {
      expect(ratio(P(fg), P(bg))).toBeGreaterThanOrEqual(min);
    });
  }
});
