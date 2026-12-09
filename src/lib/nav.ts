import { flushSync } from 'react-dom';

export type NavDir = 'forward' | 'back' | 'finish' | 'none';

/**
 * 画面遷移を View Transitions API で行う（Safari 18+ / Chrome 111+）。
 * 非対応ならそのまま切り替える。方向は html[data-nav] で CSS に渡す（types 指定より対応が広い）。
 */
export function navigate(update: () => void, dir: NavDir) {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { finished: Promise<void> } };
  if (dir === 'none' || !doc.startViewTransition) {
    update();
    window.scrollTo(0, 0);
    return;
  }
  document.documentElement.dataset.nav = dir;
  const t = doc.startViewTransition(() => {
    flushSync(update);
    window.scrollTo(0, 0);
  });
  t.finished.finally(() => {
    delete document.documentElement.dataset.nav;
  });
}

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
