import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOOT_TIMING, INTRO_TIMING } from '../src/lib/boot.ts';

// 起動表示 → ホームの登場（2026-12-09 本人指示「ホーム一瞬すぎ」）の約束ごと
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const homeCss = readFileSync(new URL('../src/screens/Home.module.css', import.meta.url), 'utf8');

describe('起動表示', () => {
  it('#boot は #root の外にある（React の描画で作り直されず、退場まで同じ要素が続く）', () => {
    expect(html).toMatch(/<div id="boot" class="boot"[^>]*>.*<\/div>\s*<div id="root"><\/div>/s);
  });
  it('電池のセルは4つ。4つ目は .is-ready（読み込み完了）でだけ満ちる', () => {
    expect(html.match(/class="boot-mc"/g)?.length).toBe(4);
    expect(html).toContain('.boot.is-ready .boot-mc:nth-child(4)');
  });
  it('reduced-motion の指定がある', () => {
    expect(html).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.boot-mc/);
  });
  it('待たせすぎない：起動表示の最低時間＋退場で 1.3 秒以内', () => {
    expect(BOOT_TIMING.minReadyAt + BOOT_TIMING.readyHold + BOOT_TIMING.leave).toBeLessThanOrEqual(1300);
  });
});

describe('ホームの登場', () => {
  it('段の遅れは design-plan のモーション値（バネ 410ms）に合わせ、全体で 2 秒以内に属性を外す', () => {
    expect(INTRO_TIMING.rise).toBe(410);
    expect(INTRO_TIMING.total).toBeLessThanOrEqual(2000);
  });
  it('reduced-motion では移動・伸びを止める', () => {
    expect(homeCss).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.page\[data-intro="play"\] \.reveal \{ animation: home-fade/);
  });
});
