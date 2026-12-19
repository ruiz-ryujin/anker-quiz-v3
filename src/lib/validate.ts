/**
 * 問題データの検証。アプリ（データエラー画面）と CLI（npm run check-data）で同じものを使う。
 * 実行時の import を持たない（Node の型ストリップでそのまま動かすため）。
 */
import type { Dataset } from './types.ts';

export interface Issue {
  /** どこが（例「questions[3] (id: sample-order-1) › answer」） */
  where: string;
  /** 何が違うか＋直し方 */
  message: string;
}

const FORMATS = ['single', 'photo', 'multi', 'order'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isStrArr = (v: unknown): v is string[] => Array.isArray(v) && v.every(isStr);
const isInt = (v: unknown): v is number => Number.isInteger(v);

export function validateDataset(input: unknown): { ok: true; data: Dataset; issues: [] } | { ok: false; issues: Issue[] } {
  const issues: Issue[] = [];
  const add = (where: string, message: string) => issues.push({ where, message });

  if (!isObj(input)) {
    return { ok: false, issues: [{ where: '全体', message: 'JSON のいちばん外側が { } のオブジェクトになっていません。' }] };
  }
  const d = input as Record<string, unknown>;
  if (d.schema !== 1) add('schema', '"schema": 1 を書いてください（データ形式の版です）。');

  const meta = d.meta;
  if (!isObj(meta)) add('meta', 'meta（題名・版）がありません。{"title": "...", "version": "..."} を書いてください。');
  else {
    if (!isStr(meta.title)) add('meta › title', '題名（title）が空です。');
    if (!isStr(meta.version)) add('meta › version', '版（version）が空です。例 "2026-12-09"');
  }

  const ids = (arr: unknown, name: string): Set<string> => {
    const set = new Set<string>();
    if (!Array.isArray(arr)) { add(name, `${name} が配列 [ ] になっていません。`); return set; }
    arr.forEach((x, i) => {
      if (!isObj(x) || !isStr(x.id)) { add(`${name}[${i}]`, 'id がありません。'); return; }
      if (set.has(x.id)) add(`${name}[${i}] (id: ${x.id})`, `id「${x.id}」が重複しています。別の id にしてください。`);
      set.add(x.id);
      if (name !== 'products' && name !== 'glossary' && !isStr(x.name)) add(`${name}[${i}] (id: ${x.id})`, '名前（name）が空です。');
    });
    return set;
  };
  const cats = ids(d.categories, 'categories');
  const fields = ids(d.fields, 'fields');
  const prods = ids(d.products, 'products');
  if (Array.isArray(d.fields)) d.fields.forEach((f, i) => {
    if (isObj(f) && f.category !== undefined && !cats.has(String(f.category))) add(`fields[${i}] (id: ${String(f.id)}) › category`, `章「${String(f.category)}」が categories にありません。`);
  });
  if (Array.isArray(d.products)) {
    d.products.forEach((p, i) => {
      if (!isObj(p)) return;
      const w = `products[${i}] (id: ${String(p.id)})`;
      if (!isStr(p.name)) add(w, '正式名（name）が空です。');
      if (p.image !== undefined && !isStr(p.image)) add(w + ' › image', '写真のパス（image）は文字列で書いてください。');
      if (p.specs !== undefined) {
        if (!Array.isArray(p.specs)) add(w + ' › specs', 'specs は配列で書いてください。');
        else p.specs.forEach((s, j) => { if (!isObj(s) || !isStr(s.label) || !isStr(s.value)) add(`${w} › specs[${j}]`, 'label と value を書いてください。'); });
      }
    });
  }
  if (Array.isArray(d.glossary)) {
    ids(d.glossary, 'glossary');
    d.glossary.forEach((g, i) => {
      if (!isObj(g)) return;
      const w = `glossary[${i}] (id: ${String(g.id)})`;
      if (!isStr(g.term)) add(w, '見出し語（term）が空です。');
      if (!isStrArr(g.match) || g.match.length === 0) add(w + ' › match', '本文中で探す文字列（match）を1つ以上、配列で書いてください。');
      if (!isStr(g.body)) add(w + ' › body', '説明（body）が空です。');
    });
  } else add('glossary', 'glossary（用語）が配列になっていません。用語が無い時は [] と書いてください。');

  const sample = isObj(meta) && meta.sample === true;
  const qids = new Set<string>();
  if (!Array.isArray(d.questions) || d.questions.length === 0) {
    add('questions', '問題（questions）が1問もありません。');
  } else {
    d.questions.forEach((q, i) => {
      if (!isObj(q)) { add(`questions[${i}]`, '問題が { } のオブジェクトになっていません。'); return; }
      const w = `questions[${i}] (id: ${String(q.id ?? '?')})`;
      if (!isStr(q.id)) add(w, 'id がありません。');
      else {
        if (qids.has(q.id)) add(w, `id「${q.id}」が重複しています。`);
        qids.add(q.id);
        if (sample && !q.id.startsWith('sample-')) add(w, 'サンプルデータの問題 id は "sample-" で始めてください（本番の問題と取り違えないため）。');
        if (!sample && q.id.startsWith('sample-')) add(w, '本番データに "sample-" で始まる id があります。サンプルを消し忘れていませんか。');
      }
      if (!FORMATS.includes(String(q.format))) add(w + ' › format', `形式（format）は ${FORMATS.join(' / ')} のどれかです。`);
      if (!isStr(q.category) || !cats.has(q.category)) add(w + ' › category', `章「${String(q.category)}」が categories にありません。`);
      if (!isStr(q.field) || !fields.has(q.field)) add(w + ' › field', `分野「${String(q.field)}」が fields にありません。`);
      const stem = q.stem;
      if (!isObj(stem) || !isStr(stem.ask)) add(w + ' › stem.ask', '問い（stem.ask）が空です。');
      else {
        if (stem.situation !== undefined && !isStr(stem.situation)) add(w + ' › stem.situation', '状況（situation）は文字列で書いてください。');
        if (isStr(stem.situation) && /^[「『]/.test(stem.situation.trim())) add(w + ' › stem.situation', 'セリフは「」を付けずに書き、speaker に「お客さま」等を入れてください（画面で引用として組みます）。');
        if (stem.productId !== undefined && !prods.has(String(stem.productId))) add(w + ' › stem.productId', `商品「${String(stem.productId)}」が products にありません。`);
      }
      const ex = q.explanation;
      if (!isObj(ex) || !isStr(ex.summary)) add(w + ' › explanation.summary', '解説の結論（explanation.summary）が空です。');
      else if (ex.productId !== undefined && !prods.has(String(ex.productId))) add(w + ' › explanation.productId', `商品「${String(ex.productId)}」が products にありません。`);

      const choiceCheck = (min: number) => {
        if (!isStrArr(q.choices) || q.choices.length < min) { add(w + ' › choices', `選択肢（choices）を${min}つ以上書いてください。`); return 0; }
        if (q.choices.length > 9) add(w + ' › choices', '選択肢は9つまでにしてください（1〜9キーで選べる数）。');
        return q.choices.length;
      };
      switch (q.format) {
        case 'single': {
          const n = choiceCheck(2);
          if (!isInt(q.answer) || q.answer < 0 || q.answer >= n) add(w + ' › answer', `正解（answer）は 0〜${Math.max(0, n - 1)} の数字です（0 が1つ目の選択肢）。`);
          break;
        }
        case 'photo': {
          const n = choiceCheck(2);
          if (isStrArr(q.choices)) q.choices.forEach((c, j) => { if (!prods.has(c)) add(`${w} › choices[${j}]`, `写真つきの選択肢は商品 id を書きます。「${c}」が products にありません。`); });
          if (!isInt(q.answer) || q.answer < 0 || q.answer >= n) add(w + ' › answer', `正解（answer）は 0〜${Math.max(0, n - 1)} の数字です。`);
          break;
        }
        case 'multi': {
          const n = choiceCheck(3);
          const a = q.answers;
          if (!Array.isArray(a) || a.length < 2 || !a.every((x) => isInt(x) && x >= 0 && x < n)) add(w + ' › answers', `正解（answers）は 0〜${Math.max(0, n - 1)} の数字を2つ以上、配列で書いてください。`);
          else if (new Set(a).size !== a.length) add(w + ' › answers', '正解の数字が重複しています。');
          else if (a.length === n) add(w + ' › answers', '全部が正解だと「選ぶ」問題になりません。');
          break;
        }
        case 'order': {
          if (!isStrArr(q.items) || q.items.length < 3) add(w + ' › items', '並べる項目（items）を「正しい順」に3つ以上書いてください。');
          else if (q.items.length > 7) add(w + ' › items', '並べる項目は7つまでにしてください（スマホ1画面に収める）。');
          else if (new Set(q.items).size !== q.items.length) add(w + ' › items', '同じ文の項目があると順番が決まりません。');
          break;
        }
      }
      if (q.compare !== undefined) {
        const c = q.compare;
        if (!isObj(c) || !Array.isArray(c.products) || c.products.length !== 2 || !c.products.every((p) => prods.has(String(p)))) add(w + ' › compare.products', '比較する2商品の id を products から書いてください。');
        else if (!Array.isArray(c.rows) || c.rows.length === 0) add(w + ' › compare.rows', '比較の行（rows）を1行以上書いてください。');
      }
    });
  }

  if (issues.length) return { ok: false, issues };
  return { ok: true, data: input as unknown as Dataset, issues: [] };
}
