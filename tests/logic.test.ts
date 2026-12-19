import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { grade, makePermutation, canSubmit } from '../src/lib/quiz.ts';
import { applyResult, dueForReview, batteryCells, DAY, loadProgress } from '../src/lib/progress.ts';
import { adviseReview, fieldReviewQueue, fieldStats } from '../src/lib/weakness.ts';
import { parseHistory, pickHistory } from '../src/lib/history.ts';
import type { AnswerEvent } from '../src/lib/types.ts';
import sampleHistory from '../public/data/sample-history.json';
import { validateDataset } from '../src/lib/validate.ts';
import type { Question } from '../src/lib/types.ts';

// 採点のテストは全形式（写真・並び替え含む）がそろった旧サンプル（商品のダミー）で行う。公開データは第1章のダミー（2026-12-19〜）
const data = JSON.parse(readFileSync(new URL('./fixtures/product-sample.json', import.meta.url), 'utf8'));
const pub = JSON.parse(readFileSync(new URL('../public/data/questions.json', import.meta.url), 'utf8'));
const q = (id: string) => data.questions.find((x: Question) => x.id === id) as Question;

describe('grade', () => {
  it('single', () => {
    expect(grade(q('sample-single-1'), { format: 'single', picked: 0 }).verdict).toBe('correct');
    expect(grade(q('sample-single-1'), { format: 'single', picked: 2 }).verdict).toBe('wrong');
  });
  it('multi: 完全・一部・外れ', () => {
    const m = q('sample-multi-2');
    expect(grade(m, { format: 'multi', picked: [3, 0, 1] }).verdict).toBe('correct');
    expect(grade(m, { format: 'multi', picked: [0, 2] })).toEqual({ verdict: 'partial', hits: 1, total: 3 });
    expect(grade(m, { format: 'multi', picked: [2] }).verdict).toBe('wrong');
  });
  it('order: 位置ごとの正解数', () => {
    const o = q('sample-order-1');
    expect(grade(o, { format: 'order', sequence: [0, 1, 2, 3] }).verdict).toBe('correct');
    expect(grade(o, { format: 'order', sequence: [1, 0, 2, 3] })).toEqual({ verdict: 'wrong', hits: 2, total: 4 });
  });
  it('canSubmit', () => {
    expect(canSubmit(q('sample-order-1'), { format: 'order', sequence: [0, 1] })).toBe(false);
    expect(canSubmit(q('sample-multi-1'), { format: 'multi', picked: [] })).toBe(false);
  });
});

describe('permutation', () => {
  it('並び替えは正しい順のまま出さない', () => {
    let s = 0; const rand = () => 0.999999 * ((s = (s * 9301 + 49297) % 233280) / 233280);
    for (let i = 0; i < 50; i++) {
      const p = makePermutation(q('sample-order-1'), rand);
      expect(p.every((v, k) => v === k)).toBe(false);
      expect([...p].sort()).toEqual([0, 1, 2, 3]);
    }
  });
});

describe('progress', () => {
  it('間隔：不正解→1日、1回→3日、2回連続→7日', () => {
    const t = 1_000_000;
    const a = applyResult(undefined, 'wrong', t);
    expect(a.due - t).toBe(DAY);
    const b = applyResult(a, 'correct', t);
    expect(b.due - t).toBe(3 * DAY);
    const c = applyResult(b, 'correct', t);
    expect(c.due - t).toBe(7 * DAY);
    expect(applyResult(c, 'partial', t).streak).toBe(0);
  });
  it('今日の復習は期限切れかつ未習得だけ', () => {
    const ids = new Set(['a', 'b', 'c']);
    const now = 10 * DAY;
    const recs = {
      a: { n: 1, streak: 0, last: 0, due: now - 1, wrong: 1 },
      b: { n: 2, streak: 2, last: 0, due: now - 1, wrong: 0 },
      c: { n: 1, streak: 0, last: 0, due: now + 1, wrong: 1 },
      z: { n: 1, streak: 0, last: 0, due: 0, wrong: 1 },
    };
    expect(dueForReview(recs, ids, now)).toEqual(['a']);
  });
  it('電池セル', () => {
    expect(batteryCells(0, 10)).toBe(0);
    expect(batteryCells(1, 10)).toBe(1);
    expect(batteryCells(10, 10)).toBe(4);
    expect(batteryCells(0, 0)).toBe(0);
  });
  it('壊れた保存データは初期化して知らせる', () => {
    expect(loadProgress({ getItem: () => '{oops' }).recovered).toBe(true);
    expect(loadProgress({ getItem: () => null }).recovered).toBe(false);
  });
});

describe('validate', () => {
  it('サンプルデータは通る（公開用・テスト用とも）', () => {
    for (const d of [pub, data]) {
      const r = validateDataset(d);
      if (!r.ok) console.log(r.issues);
      expect(r.ok).toBe(true);
    }
  });
  it('公開データは第1章42問（7分野・最低5問）＋第2章は準備中（0問）。本番の問題を入れていない', () => {
    expect(pub.meta.sample).toBe(true);
    expect(pub.questions.length).toBe(42);
    const per = Object.fromEntries(pub.fields.map((f: { id: string }) => [f.id, pub.questions.filter((q: Question) => q.field === f.id).length]));
    expect(Object.values(per)).toEqual([5, 5, 5, 5, 8, 9, 5]);
    expect(pub.questions.filter((q: Question) => q.category === 'products').length).toBe(0);
    expect(pub.questions.every((q: Question) => q.id.startsWith('sample-') && q.stem.ask.includes('サンプル'))).toBe(true);
  });
  it('分野の章（category）が categories に無いとエラー', () => {
    const bad = structuredClone(pub);
    bad.fields[0].category = 'nope';
    const r = validateDataset(bad);
    expect(r.ok ? [] : r.issues.map((i) => i.where)).toContain('fields[0] (id: philosophy) › category');
  });
  it('壊れたデータは場所つきで日本語のエラー', () => {
    const bad = structuredClone(data);
    bad.questions[0].answer = 9;
    bad.questions[1].category = 'nope';
    bad.questions[2].stem.situation = '「こんにちは」';
    const r = validateDataset(bad);
    expect(r.ok).toBe(false);
    const w = r.ok ? [] : r.issues.map((i) => i.where);
    expect(w.some((x) => x.includes('sample-single-1') && x.includes('answer'))).toBe(true);
    expect(w.some((x) => x.includes('category'))).toBe(true);
    expect(w.some((x) => x.includes('situation'))).toBe(true);
  });
});

describe('復習した方がいい分野（分野別の正答率）', () => {
  const ev = (field: string, pattern: string, day = 1): AnswerEvent[] =>
    [...pattern].map((c, i) => ({ qid: `${field}-q`, field, verdict: c === 'o' ? 'correct' : c === 'p' ? 'partial' : 'wrong', at: new Date(Date.UTC(2026, 11, day, 0, i)).toISOString() }));
  const ds = {
    fields: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }, { id: 'empty', name: '問題なし' }],
    questions: ['a', 'a', 'b', 'c'].map((f, i) => ({ id: `q${i}`, field: f })) as never,
  };
  it('履歴なし → no-data（初回の空状態）', () => {
    const a = adviseReview(fieldStats([], ds));
    expect(a.kind).toBe('no-data');
    if (a.kind === 'no-data') { expect(a.nearest).toBeNull(); expect(a.need).toBe(5); }
  });
  it('5問未満の分野だけ → no-data と「あと何問」', () => {
    const a = adviseReview(fieldStats(ev('b', 'oxo'), ds));
    expect(a.kind).toBe('no-data');
    if (a.kind === 'no-data') { expect(a.nearest?.field).toBe('b'); expect(a.need).toBe(2); }
  });
  it('低い順に並び、80% 以上は出さない。一部正解は不正解に数える', () => {
    const a = adviseReview(fieldStats([...ev('a', 'ooooo'), ...ev('b', 'oxxxx'), ...ev('c', 'ooopp'), ...ev('empty', 'xxxxx')], ds));
    expect(a.kind).toBe('review');
    if (a.kind === 'review') expect(a.weak.map((f) => [f.field, f.rate])).toEqual([['b', 0.2], ['c', 0.6]]);
  });
  it('全分野 80% 以上 → all-good（いちばん低い分野を添える）', () => {
    const a = adviseReview(fieldStats([...ev('a', 'oooooooooo'), ...ev('b', 'ooooxooooo')], ds));
    expect(a.kind).toBe('all-good');
    if (a.kind === 'all-good') expect(a.lowest.field).toBe('b');
  });
  it('直近20件だけで計算する（昔の失敗を引きずらない）', () => {
    const old = ev('a', 'xxxxxxxxxx', 1);
    const recent = ev('a', 'oooooooooooooooooooo', 5);
    const st = fieldStats([...old, ...recent], ds).find((f) => f.field === 'a')!;
    expect(st.attempts).toBe(20);
    expect(st.rate).toBe(1);
  });
  it('分野の復習：間違えたまま → 期限 → 未回答 → 覚えた', () => {
    const data = { questions: ['w', 'd', 'n', 'm', 'x'].map((id) => ({ id, field: id === 'x' ? 'other' : 'f' })) as never };
    const now = 10 * DAY;
    const recs = {
      m: { n: 2, streak: 2, last: 1, due: now + DAY, wrong: 0 },
      d: { n: 1, streak: 1, last: 2, due: now - 1, wrong: 0 },
      w: { n: 1, streak: 0, last: 3, due: now - 1, wrong: 1 },
    };
    expect(fieldReviewQueue('f', data, recs, now)).toEqual(['w', 'd', 'n', 'm']);
  });
  it('サンプル履歴は読める・端末に記録があればそちらを使う', () => {
    const h = parseHistory(sampleHistory);
    expect(h?.answers.length).toBeGreaterThan(0);
    expect(pickHistory([], h, 'auto').source).toBe('sample');
    expect(pickHistory(ev('a', 'o'), h, 'auto').source).toBe('local');
    expect(pickHistory([], h, 'local').source).toBe('local');
    expect(parseHistory({ schema: 1, answers: [{ qid: 1 }, { qid: 'a', field: 'a', verdict: 'correct', at: 'x' }] })?.answers.length).toBe(0);
  });
  it('サンプル履歴の正答率（ホームに出る値）', () => {
    const a = adviseReview(fieldStats(parseHistory(sampleHistory)!.answers, pub));
    expect(a.kind).toBe('review');
    if (a.kind === 'review') expect(a.weak.map((f) => `${f.field}:${Math.round(f.rate * 100)}`)).toEqual(['numbers:40', 'compliance:60']);
  });
});

describe('FLIP の時間の読み取り（WebKit は秒で返す）', async () => {
  const { cssTimeMs } = await import('../src/lib/flip.ts');
  it('ms と s のどちらでも ms に', () => {
    expect(cssTimeMs('210ms', 1)).toBe(210);
    expect(cssTimeMs(' .21s', 1)).toBeCloseTo(210);
    expect(cssTimeMs('0.21s', 1)).toBeCloseTo(210);
    expect(cssTimeMs('', 210)).toBe(210);
  });
});
