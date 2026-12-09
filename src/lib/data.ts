import type { Dataset } from './types.ts';
import { validateDataset, type Issue } from './validate.ts';

export type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: Dataset }
  | { status: 'network-error'; detail: string }
  | { status: 'invalid'; issues: Issue[] };

export const DATA_URL = `${import.meta.env.BASE_URL}data/questions.json`;

export async function loadDataset(url = DATA_URL): Promise<LoadState> {
  let json: unknown;
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return { status: 'network-error', detail: `HTTP ${res.status}` };
    const text = await res.text();
    try {
      json = JSON.parse(text);
    } catch (e) {
      return { status: 'invalid', issues: [{ where: 'JSON の書き方', message: `JSON として読めません（${(e as Error).message}）。カンマの付け忘れ・付けすぎ、" の閉じ忘れがよくある原因です。` }] };
    }
  } catch (e) {
    return { status: 'network-error', detail: (e as Error).message };
  }
  const r = validateDataset(json);
  return r.ok ? { status: 'ready', data: r.data } : { status: 'invalid', issues: r.issues };
}

/** データから引くための索引 */
export function indexDataset(d: Dataset) {
  const products = new Map(d.products.map((p) => [p.id, p]));
  const questions = new Map(d.questions.map((q) => [q.id, q]));
  const categories = new Map(d.categories.map((c) => [c.id, c]));
  const fields = new Map(d.fields.map((f) => [f.id, f]));
  return { products, questions, categories, fields, ids: new Set(questions.keys()) };
}
export type DataIndex = ReturnType<typeof indexDataset>;
