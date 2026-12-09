import type { AnswerEvent, Response, Verdict } from './types.ts';

/**
 * 学習の記録（端末の localStorage に保存。サーバーには送らない）。
 * 復習の間隔は「不正解→翌日、1回正解→3日後、2回連続正解→7日後」。
 * ※ 日数は設計上の仮置き（文献で一意に決まらない。r2-01 §2-4）。
 */
export interface QuestionRecord {
  /** 回答した回数 */
  n: number;
  /** 連続正解数（不正解・一部正解で 0 に戻る） */
  streak: number;
  /** 最後に答えた時刻（ms） */
  last: number;
  /** 次に復習へ出す時刻（ms） */
  due: number;
  /** 不正解の累計 */
  wrong: number;
}

export interface SessionResult {
  verdict: Verdict;
  response: Response;
  hits?: number;
  total?: number;
}

export interface SavedSession {
  id: string;
  title: string;
  /** どこから始めたか（もう一度、のため） */
  origin: { kind: 'set'; category?: string; field?: string; count: number } | { kind: 'review' } | { kind: 'bookmarks' } | { kind: 'retry' };
  qids: string[];
  /** 表示順（元の添字の並び） */
  perms: Record<string, number[]>;
  index: number;
  results: Record<string, SessionResult>;
  startedAt: number;
  finishedAt?: number;
  /** 開始時点の分野ごとの電池セル（結果画面で増減を見せる） */
  startCells?: Record<string, number>;
}

export interface Progress {
  v: 1;
  records: Record<string, QuestionRecord>;
  bookmarks: string[];
  /** 学習した日（ローカル日付 YYYY-MM-DD）。ホームの「はじめての1セット」の判定に使う */
  days: string[];
  /** 回答の記録（新しいものが後ろ。上限 MAX_LOCAL_ANSWERS）。分野別の正答率の計算に使う（lib/weakness.ts） */
  answers: AnswerEvent[];
  /** 途中のセッション（続きから） */
  session: SavedSession | null;
  /** 最後に終えたセッション（結果画面の再表示用） */
  lastFinished: SavedSession | null;
}

export const DAY = 24 * 60 * 60 * 1000;
export const MASTERED_STREAK = 2;

export function emptyProgress(): Progress {
  return { v: 1, records: {}, bookmarks: [], days: [], answers: [], session: null, lastFinished: null };
}

export function intervalFor(streak: number): number {
  if (streak <= 0) return 1 * DAY;
  if (streak === 1) return 3 * DAY;
  return 7 * DAY;
}

export function localDate(t: number): string {
  const d = new Date(t);
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** 1問の結果を記録に反映した新しい記録を返す（純関数） */
export function applyResult(prev: QuestionRecord | undefined, verdict: Verdict, now: number): QuestionRecord {
  const base: QuestionRecord = prev ?? { n: 0, streak: 0, last: 0, due: 0, wrong: 0 };
  const correct = verdict === 'correct';
  const streak = correct ? base.streak + 1 : 0;
  return {
    n: base.n + 1,
    streak,
    last: now,
    due: now + intervalFor(streak),
    wrong: base.wrong + (correct ? 0 : 1),
  };
}

export function isMastered(r: QuestionRecord | undefined): boolean {
  return !!r && r.streak >= MASTERED_STREAK;
}

/** 今日の復習：答えたことがあり、期限が来ていて、まだ「覚えた」になっていない問題 */
export function dueForReview(records: Record<string, QuestionRecord>, validIds: Set<string>, now: number): string[] {
  return Object.entries(records)
    .filter(([id, r]) => validIds.has(id) && r.n > 0 && r.due <= now && r.streak < MASTERED_STREAK)
    .sort((a, b) => a[1].due - b[1].due)
    .map(([id]) => id);
}

/** 間違えたまま（最後の回答が不正解・一部正解）の問題 */
export function stillWrong(records: Record<string, QuestionRecord>, validIds: Set<string>): string[] {
  return Object.entries(records)
    .filter(([id, r]) => validIds.has(id) && r.n > 0 && r.streak === 0)
    .sort((a, b) => b[1].last - a[1].last)
    .map(([id]) => id);
}

/** 電池（覚えた度）：0〜4 セル。覚えた問題の割合を 4 段階に丸める。1問でも覚えたら最低1セル */
export function batteryCells(mastered: number, total: number): number {
  if (total === 0 || mastered === 0) return 0;
  return Math.max(1, Math.min(4, Math.round((mastered / total) * 4)));
}

/* ---------- 保存（版つき・壊れていたら初期化して知らせる） ---------- */

const KEY = 'tentou-drill:progress';

export function loadProgress(storage: Pick<Storage, 'getItem'> = localStorage): { progress: Progress; recovered: boolean } {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return { progress: emptyProgress(), recovered: false };
    const p = JSON.parse(raw);
    if (p && p.v === 1 && typeof p.records === 'object' && Array.isArray(p.bookmarks) && Array.isArray(p.days)) {
      return { progress: { ...emptyProgress(), ...p, answers: Array.isArray(p.answers) ? p.answers : [] }, recovered: false };
    }
    return { progress: emptyProgress(), recovered: true };
  } catch {
    return { progress: emptyProgress(), recovered: true };
  }
}

export function saveProgress(p: Progress, storage: Pick<Storage, 'setItem'> = localStorage): boolean {
  try {
    storage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
