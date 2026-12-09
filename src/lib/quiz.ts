import type { Grade, Question, Response } from './types.ts';

/** 乱数（テストで差し替えられるように引数で受ける） */
export type Rand = () => number;

export function shuffle<T>(arr: readonly T[], rand: Rand = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 選択肢・項目の数 */
export function optionCount(q: Question): number {
  return q.format === 'order' ? q.items.length : q.choices.length;
}

/**
 * 表示順（元の添字の並び）。並び替えは「正しい順のまま」にならないように振り直す。
 */
export function makePermutation(q: Question, rand: Rand = Math.random): number[] {
  const idx = Array.from({ length: optionCount(q) }, (_, i) => i);
  let p = shuffle(idx, rand);
  if (q.format === 'order') {
    for (let tries = 0; tries < 8 && p.every((v, i) => v === i); tries++) p = shuffle(idx, rand);
    if (p.every((v, i) => v === i)) p = [...idx.slice(1), idx[0]];
  }
  return p;
}

export function grade(q: Question, r: Response): Grade {
  switch (q.format) {
    case 'single':
    case 'photo': {
      if (r.format !== 'single' && r.format !== 'photo') throw new Error('response mismatch');
      return { verdict: r.picked === q.answer ? 'correct' : 'wrong' };
    }
    case 'multi': {
      if (r.format !== 'multi') throw new Error('response mismatch');
      const want = new Set(q.answers);
      const got = new Set(r.picked);
      const hits = [...got].filter((x) => want.has(x)).length;
      const extra = got.size - hits;
      if (hits === want.size && extra === 0) return { verdict: 'correct', hits, total: want.size };
      if (hits > 0) return { verdict: 'partial', hits, total: want.size };
      return { verdict: 'wrong', hits, total: want.size };
    }
    case 'order': {
      if (r.format !== 'order') throw new Error('response mismatch');
      const hits = r.sequence.filter((v, i) => v === i).length;
      const total = q.items.length;
      return { verdict: hits === total ? 'correct' : 'wrong', hits, total };
    }
  }
}

/** 「確定」できる状態か */
export function canSubmit(q: Question, r: Response | null): boolean {
  if (!r) return false;
  if (r.format === 'multi') return r.picked.length > 0;
  if (r.format === 'order') return r.sequence.length === optionCount(q);
  return r.picked >= 0;
}

/** 正解の文字表現（判定シートの「正解は」） */
export function correctLabel(q: Question, productName: (id: string) => string): string[] {
  switch (q.format) {
    case 'single':
      return [q.choices[q.answer]];
    case 'photo':
      return [productName(q.choices[q.answer])];
    case 'multi':
      return q.answers.slice().sort((a, b) => a - b).map((i) => q.choices[i]);
    case 'order':
      return q.items.slice();
  }
}

/** 形式ごとの指示（画面上の動詞） */
export function instruction(q: Question): string {
  switch (q.format) {
    case 'single':
    case 'photo':
      return '1つ選ぶ';
    case 'multi':
      return `${q.answers.length}つ選ぶ`;
    case 'order':
      return '順番に並べる';
  }
}
