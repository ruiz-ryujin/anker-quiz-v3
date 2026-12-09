import type { AnswerEvent, StudyHistory } from './types.ts';

/**
 * 正答率の計算に使う学習履歴の「出どころ」を1か所で決める（後で実データに差し替える時はここだけ直す）。
 *  - local  … この端末でアプリが記録した回答（progress.answers）。本番はこれ。
 *  - sample … public/data/sample-history.json のダミー。サンプルの問題データ（meta.sample）の時だけ読む。
 * 既定（auto）：端末に1件でも回答があれば local、無くてサンプル履歴があれば sample。
 * 確認用に URL で固定できる：?history=local（空状態の確認）／?history=sample
 */
export type HistoryMode = 'auto' | 'local' | 'sample';
export type HistorySourceKind = 'local' | 'sample';

export const SAMPLE_HISTORY_URL = `${import.meta.env.BASE_URL}data/sample-history.json`;
/** 端末に残す回答の上限（古い順に捨てる）。分野 × 直近20件の計算には十分 */
export const MAX_LOCAL_ANSWERS = 1000;

export function historyModeFromUrl(search: string): HistoryMode {
  const m = new URLSearchParams(search).get('history');
  return m === 'local' || m === 'sample' ? m : 'auto';
}

export function pickHistory(local: readonly AnswerEvent[], sample: StudyHistory | null, mode: HistoryMode): { events: readonly AnswerEvent[]; source: HistorySourceKind } {
  if (mode === 'sample' && sample) return { events: sample.answers, source: 'sample' };
  if (mode === 'local') return { events: local, source: 'local' };
  if (local.length === 0 && sample) return { events: sample.answers, source: 'sample' };
  return { events: local, source: 'local' };
}

const VERDICTS = new Set(['correct', 'partial', 'wrong']);

/** 履歴ファイルの検証。壊れた行は捨てて、使える行だけ返す（ダミーなので画面は止めない） */
export function parseHistory(input: unknown): StudyHistory | null {
  if (typeof input !== 'object' || input === null) return null;
  const h = input as Record<string, unknown>;
  if (h.schema !== 1 || !Array.isArray(h.answers)) return null;
  const answers = h.answers.filter((a): a is AnswerEvent => {
    if (typeof a !== 'object' || a === null) return false;
    const e = a as Record<string, unknown>;
    return typeof e.qid === 'string' && typeof e.field === 'string' && typeof e.verdict === 'string' && VERDICTS.has(e.verdict) && typeof e.at === 'string' && !Number.isNaN(Date.parse(e.at));
  });
  return { schema: 1, sample: h.sample === true, note: typeof h.note === 'string' ? h.note : undefined, answers };
}

export async function loadSampleHistory(url = SAMPLE_HISTORY_URL): Promise<StudyHistory | null> {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    return parseHistory(await res.json());
  } catch {
    return null;
  }
}
