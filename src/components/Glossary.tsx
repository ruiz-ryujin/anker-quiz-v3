import { createContext, Fragment, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { GlossaryTerm } from '../lib/types.ts';
import { NoBreakWords } from './ProductName.tsx';
import s from './Glossary.module.css';

interface Ctx {
  terms: GlossaryTerm[];
  openId: string | null;
  open: (id: string, anchor: HTMLElement) => void;
}
const GlossaryCtx = createContext<Ctx>({ terms: [], openId: null, open: () => {} });

/**
 * 用語ポップオーバー。下線の語をタップすると、その語の真下（入らなければ真上）に説明が出る。
 * 語の位置から生まれる（transform-origin＝語）。Esc・外側タップ・× で閉じ、フォーカスを語に戻す。
 */
export function GlossaryProvider({ terms, children }: { terms: GlossaryTerm[]; children: ReactNode }) {
  const [state, setState] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const open = useCallback((id: string, anchor: HTMLElement) => setState((cur) => (cur?.id === id && cur.anchor === anchor ? null : { id, anchor })), []);
  const close = useCallback((restore = true) => {
    setState((cur) => {
      if (cur && restore) cur.anchor.focus();
      return null;
    });
  }, []);
  const value = useMemo(() => ({ terms, openId: state?.id ?? null, open }), [terms, state, open]);
  const term = state ? terms.find((t) => t.id === state.id) : undefined;
  return (
    <GlossaryCtx.Provider value={value}>
      {children}
      {state && term && <Popover term={term} anchor={state.anchor} onClose={close} />}
    </GlossaryCtx.Provider>
  );
}

function Popover({ term, anchor, onClose }: { term: GlossaryTerm; anchor: HTMLElement; onClose: (restore?: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; origin: string; above: boolean } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;
      const width = Math.min(360, vw - 32);
      const left = Math.min(Math.max(16, r.left + r.width / 2 - width / 2), vw - 16 - width);
      const h = ref.current?.offsetHeight ?? 140;
      const above = r.bottom + 8 + h > vh - 16 && r.top - 8 - h > 16;
      const top = above ? r.top - 8 - h : r.bottom + 8;
      setPos({ top, left, width, above, origin: `${r.left + r.width / 2 - left}px ${above ? '100%' : '0'}` });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchor]);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(true); } };
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor.contains(t)) return;
      onClose(false);
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onDown, true);
    return () => { document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onDown, true); };
  }, [anchor, onClose]);
  return (
    <div
      ref={ref}
      className={s.pop}
      role="dialog"
      aria-labelledby={`gl-${term.id}`}
      tabIndex={-1}
      data-above={pos?.above || undefined}
      style={pos ? { top: pos.top, left: pos.left, width: pos.width, transformOrigin: pos.origin } : { visibility: 'hidden', top: 0, left: 0 }}
    >
      <div className={s.head}>
        <h2 id={`gl-${term.id}`} className={s.term}>{term.term}</h2>
        <button type="button" className={s.close} onClick={() => onClose(true)} aria-label="用語の説明を閉じる">
          <X aria-hidden="true" />
        </button>
      </div>
      <p className={s.body}><NoBreakWords text={term.body} /></p>
    </div>
  );
}

function Term({ id, children }: { id: string; children: ReactNode }) {
  const { open, openId } = useContext(GlossaryCtx);
  return (
    <button
      type="button"
      className={s.termBtn}
      aria-expanded={openId === id}
      aria-haspopup="dialog"
      onClick={(e) => { e.stopPropagation(); open(id, e.currentTarget); }}
    >
      {children}
    </button>
  );
}

const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * 本文（問題文・選択肢・解説）を描く。用語に下線（1つの文の中で各用語の最初の1回だけ）、
 * 欧文の塊は折らない。`glossary={false}` で用語を付けない（選択肢の中など、ボタンの中に置く時）。
 */
export function RichText({ text, glossary = true }: { text: string; glossary?: boolean }) {
  const { terms } = useContext(GlossaryCtx);
  const nodes = useMemo(() => {
    if (!glossary || terms.length === 0) return [<NoBreakWords key="t" text={text} />];
    const pairs = terms.flatMap((t) => t.match.map((m) => [m, t.id] as const)).sort((a, b) => b[0].length - a[0].length);
    const re = new RegExp(`(${pairs.map(([m]) => escapeRe(m)).join('|')})`, 'g');
    const seen = new Set<string>();
    return text.split(re).map((part, i) => {
      if (i % 2 === 1) {
        const id = pairs.find(([m]) => m === part)?.[1];
        if (id && !seen.has(id)) {
          seen.add(id);
          return <Term key={i} id={id}><span className="nb">{part}</span></Term>;
        }
      }
      return <Fragment key={i}><NoBreakWords text={part} /></Fragment>;
    });
  }, [text, terms, glossary]);
  return <>{nodes}</>;
}
