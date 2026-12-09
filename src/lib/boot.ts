import { useEffect, useState, useSyncExternalStore } from 'react';

/**
 * 起動表示（index.html の #boot）→ ホームのつなぎ（2026-12-09 本人指示「ホーム一瞬すぎ。アニメーションつけて」）。
 *
 * 流れ（読み込みが速い時）：
 *   0ms        最初の描画。アイコン＋名前＋空の電池（iOS 起動画像と同じ位置）
 *   120〜640ms セル1〜3が順に充電（CSS、index.html）
 *   ≥480ms     データが揃い、かつ起動から 480ms 経ったら、4つ目のセルを充電（= 準備完了の合図。280ms）
 *   +300ms     退場：中身が 12px 上がって消え（240ms）、地は 140ms 遅れて消える。同時にホームが順に入る
 *   +420ms     #boot を外す
 * 遅い時は待たせ足さない（起動からの経過で数えるので、JS やデータに 480ms 以上かかった時は即 4つ目→退場）。
 * 1.2 秒を超えたら「問題を読み込んでいます」を出す（CSS）。
 */
export const BOOT_TIMING = {
  /** 起動（ナビゲーション開始）からこの時刻までは 4つ目のセルを満たさない＝起動表示を最低限見せる */
  minReadyAt: 480,
  /** 4つ目のセルの充電（バネ 280ms）＋ひと呼吸 */
  readyHold: 300,
  /** 退場の長さ（中身 240ms、地は 140ms 遅れて 240ms → 380ms）＋余裕 */
  leave: 420,
} as const;

export type BootPhase = 'splash' | 'leaving' | 'done';

const el = typeof document !== 'undefined' ? document.getElementById('boot') : null;
let phase: BootPhase = el ? 'splash' : 'done';
let started = false;
const subs = new Set<() => void>();
const set = (p: BootPhase) => { phase = p; subs.forEach((f) => f()); };

/** データの読み込みが終わった（成功・失敗とも）時に呼ぶ。何度呼んでも1回だけ動く */
export function finishBoot() {
  if (!el || started) return;
  started = true;
  const wait = Math.max(0, BOOT_TIMING.minReadyAt - performance.now());
  setTimeout(() => {
    el.classList.add('is-ready');
    setTimeout(() => {
      el.classList.add('is-leaving');
      set('leaving');
      setTimeout(() => { el.remove(); set('done'); }, BOOT_TIMING.leave);
    }, BOOT_TIMING.readyHold);
  }, wait);
}

export function useBootPhase(): BootPhase {
  return useSyncExternalStore(
    (f) => { subs.add(f); return () => { subs.delete(f); }; },
    () => phase,
    () => phase,
  );
}

/* ---------- ホームの登場（初回だけしっかり、戻った時は控えめ） ---------- */

/** 初回の登場は1回だけ（最初のホームが一度でも描かれたら使い切り。?check= で直接出題に入っても、後で戻ったホームで再演しない） */
let introPending = true;

/** 登場の長さ：1段 70ms ずつ遅らせ、各段はバネ 410ms。最後の段が終わったら属性を外す */
export const INTRO_TIMING = { step: 70, maxStep: 9, rise: 410, fillDelay: 160, total: 70 * 9 + 410 + 160 + 400 } as const;

/**
 * ホームの登場の状態。
 * - 'hold'：起動表示が出ている間（中身は透明で待つ）
 * - 'play'：起動表示の退場と同時に、下から順に入る
 * - undefined：登場なし（2回目以降のホーム）
 */
export function useHomeIntro(): 'hold' | 'play' | undefined {
  const [intro, setIntro] = useState(() => introPending);
  const boot = useBootPhase();
  useEffect(() => { introPending = false; }, []);
  const state = intro ? (boot === 'splash' ? 'hold' : 'play') : undefined;
  useEffect(() => {
    if (state !== 'play') return;
    const t = setTimeout(() => setIntro(false), INTRO_TIMING.total);
    return () => clearTimeout(t);
  }, [state]);
  return state;
}

export const prefersReducedMotionNow = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * 数字のカウントアップ（正答率）。play の時だけ delay 後に 0 → target を ease-out で数える。reduced-motion では即値。
 */
export function useCountUp(target: number, intro: 'hold' | 'play' | undefined, delay: number, duration = 520): number {
  const [v, setV] = useState(() => (intro ? 0 : target));
  useEffect(() => {
    if (intro === 'hold') { setV(0); return; }
    if (!intro || prefersReducedMotionNow()) { setV(target); return; }
    let raf = 0;
    let t0 = 0;
    const tick = (t: number) => {
      if (!t0) t0 = t;
      const k = Math.min(1, Math.max(0, (t - t0 - delay) / duration));
      const e = 1 - (1 - k) ** 3;
      setV(Math.round(target * e));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, intro, delay, duration]);
  return v;
}
