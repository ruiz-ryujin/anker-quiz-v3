import type { AnswerEvent, Dataset } from './types.ts';
import type { QuestionRecord } from './progress.ts';

/**
 * 分野別の正答率から「復習した方がいい分野」を決める（2026-12-09 本人指示：ホームの「今週の学習」の代わり）。
 * 数値は設計上の仮置き（文献で一意に決まらない）。店長と相談して変えられるよう、ここに集める。
 */
export const ADVICE = {
  /** 直近この数の回答で正答率を出す（古い失敗を引きずらない＝復習して上がったら外れる） */
  window: 20,
  /** この数より少ない分野は判定しない（1問の失敗で 0% と出さない） */
  minAttempts: 5,
  /** これ以上なら「復習しなくてよい」 */
  goodRate: 0.8,
  /** ホームに出す分野の数 */
  maxShown: 3,
  /** 分野の復習1回の問題数 */
  setSize: 10,
} as const;

export interface FieldStat {
  field: string;
  name: string;
  /** 判定に使った回答数（直近 window 件まで） */
  attempts: number;
  correct: number;
  /** 0〜1。attempts が 0 なら 0 */
  rate: number;
  /** この分野の問題数（0 の分野は復習に入れないので出さない） */
  questionCount: number;
}

export type Advice =
  /** どの分野も minAttempts に届かない（初回など） */
  | { kind: 'no-data'; nearest: FieldStat | null; need: number }
  /** 判定できた分野がすべて goodRate 以上 */
  | { kind: 'all-good'; lowest: FieldStat; pending: FieldStat[] }
  /** 正答率が低い分野（低い順） */
  | { kind: 'review'; weak: FieldStat[]; more: number; pending: FieldStat[] };

/** 分野ごとの直近 window 件の正答率（純関数） */
export function fieldStats(events: readonly AnswerEvent[], data: Pick<Dataset, 'fields' | 'questions'>, window: number = ADVICE.window): FieldStat[] {
  const byField = new Map<string, AnswerEvent[]>();
  for (const e of events) {
    const list = byField.get(e.field) ?? [];
    list.push(e);
    byField.set(e.field, list);
  }
  return data.fields.map((f) => {
    const recent = (byField.get(f.id) ?? []).slice().sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, window);
    const correct = recent.filter((e) => e.verdict === 'correct').length;
    return {
      field: f.id,
      name: f.name,
      attempts: recent.length,
      correct,
      rate: recent.length ? correct / recent.length : 0,
      questionCount: data.questions.filter((q) => q.field === f.id).length,
    };
  });
}

/** 正答率から、ホームに出す復習のすすめを決める（純関数） */
export function adviseReview(stats: readonly FieldStat[], opt: { minAttempts?: number; goodRate?: number; maxShown?: number } = {}): Advice {
  const minAttempts = opt.minAttempts ?? ADVICE.minAttempts;
  const goodRate = opt.goodRate ?? ADVICE.goodRate;
  const maxShown = opt.maxShown ?? ADVICE.maxShown;
  const usable = stats.filter((s) => s.questionCount > 0);
  const judged = usable.filter((s) => s.attempts >= minAttempts);
  const pending = usable.filter((s) => s.attempts > 0 && s.attempts < minAttempts).sort((a, b) => b.attempts - a.attempts);
  if (judged.length === 0) {
    const nearest = usable.slice().sort((a, b) => b.attempts - a.attempts)[0] ?? null;
    return { kind: 'no-data', nearest: nearest && nearest.attempts > 0 ? nearest : null, need: nearest ? minAttempts - nearest.attempts : minAttempts };
  }
  // 低い順。同じ率なら回答数が多い方（確からしい方）を先に
  const sorted = judged.slice().sort((a, b) => a.rate - b.rate || b.attempts - a.attempts);
  const weak = sorted.filter((s) => s.rate < goodRate);
  if (weak.length === 0) return { kind: 'all-good', lowest: sorted[0], pending };
  return { kind: 'review', weak: weak.slice(0, maxShown), more: Math.max(0, weak.length - maxShown), pending };
}

/**
 * 分野の復習に出す問題の順：間違えたまま → 期限が来た → まだ覚えていない → 覚えた（古い順）。最大 size 問。
 * 同じ優先度の中は、最後に答えたのが古い順（答えていない問題は最優先の手前）。
 */
export function fieldReviewQueue(field: string, data: Pick<Dataset, 'questions'>, records: Record<string, QuestionRecord>, now: number, size: number = ADVICE.setSize): string[] {
  const rank = (r: QuestionRecord | undefined) => {
    if (!r || r.n === 0) return 2; // 未回答
    if (r.streak === 0) return 0; // 間違えたまま
    if (r.due <= now && r.streak < 2) return 1; // 期限
    if (r.streak < 2) return 3;
    return 4; // 覚えた
  };
  return data.questions
    .filter((q) => q.field === field)
    .map((q) => ({ id: q.id, k: rank(records[q.id]), last: records[q.id]?.last ?? 0 }))
    .sort((a, b) => a.k - b.k || a.last - b.last)
    .slice(0, size)
    .map((x) => x.id);
}

/** 正答率の表示（整数％） */
export const pct = (rate: number) => Math.round(rate * 100);
