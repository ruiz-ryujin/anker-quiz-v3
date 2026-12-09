import { useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from './nav.ts';

/**
 * FLIP（First-Last-Invert-Play）。container の中の [data-flip-id] 要素が、
 * 前回の描画位置から今回の位置へ「飛んで」移動して見えるようにする。
 * 別の DOM 要素でも data-flip-id が同じなら同じものとして扱う（バンク ⇄ 解答列）。
 * 動きは spring-fast（r2-04：k1400 ζ0.9 → 210ms）。
 */
/** CSS の時間（"210ms" / ".21s" / "0.21s"）を ms に。WebKit は未登録のカスタムプロパティでも秒に直して返すことがある（3周目で発見：0.21ms になり FLIP が見えなかった） */
export function cssTimeMs(v: string, fallback: number): number {
  const t = v.trim();
  const n = parseFloat(t);
  if (!Number.isFinite(n)) return fallback;
  if (t.endsWith('ms')) return n;
  if (t.endsWith('s')) return n * 1000;
  return n;
}

/** 位置はページ座標で持つ（描画の合間にスクロールしても、ずれた距離を飛ばない） */
const pageRect = (n: HTMLElement) => { const r = n.getBoundingClientRect(); return { left: r.left + window.scrollX, top: r.top + window.scrollY }; };

export function useFlip(container: React.RefObject<HTMLElement | null>, dep: unknown) {
  const last = useRef(new Map<string, { left: number; top: number }>());
  useLayoutEffect(() => {
    const el = container.current;
    if (!el) return;
    const nodes = Array.from(el.querySelectorAll<HTMLElement>('[data-flip-id]'));
    const next = new Map<string, { left: number; top: number }>();
    for (const n of nodes) next.set(n.dataset.flipId!, pageRect(n));
    if (!prefersReducedMotion()) {
      const cs = getComputedStyle(document.documentElement);
      const easing = cs.getPropertyValue('--ease-spring-fast').trim() || 'ease-out';
      const duration = cssTimeMs(cs.getPropertyValue('--dur-fast'), 210);
      for (const n of nodes) {
        const before = last.current.get(n.dataset.flipId!);
        const after = next.get(n.dataset.flipId!)!;
        if (!before) continue;
        const dx = before.left - after.left;
        const dy = before.top - after.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        try {
          n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration, easing });
        } catch {
          n.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }], { duration, easing: 'ease-out' });
        }
      }
    }
    last.current = next;
  }, [container, dep]);
}
