import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Grade, Question, Response } from '../lib/types.ts';
import type { DataIndex } from '../lib/data.ts';
import type { SavedSession } from '../lib/progress.ts';
import { canSubmit, grade as gradeOf } from '../lib/quiz.ts';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { Button } from '../components/Button.tsx';
import { Stem } from './Stem.tsx';
import { ChoiceList, PhotoChoiceGrid } from './Choices.tsx';
import { OrderBuilder } from './OrderBuilder.tsx';
import { FeedbackSheet } from './FeedbackSheet.tsx';
import s from './QuizScreen.module.css';

interface Props {
  idx: DataIndex;
  sample: boolean;
  session: SavedSession;
  bookmarks: Set<string>;
  onAnswer: (qid: string, response: Response, grade: Grade) => void;
  onAdvance: () => void;
  onQuit: () => void;
  onToggleBookmark: (qid: string) => void;
}

const emptyResponse = (q: Question): Response =>
  q.format === 'multi' ? { format: 'multi', picked: [] } : q.format === 'order' ? { format: 'order', sequence: [] } : { format: q.format, picked: -1 };

const isEmpty = (r: Response) => (r.format === 'multi' ? r.picked.length === 0 : r.format === 'order' ? r.sequence.length === 0 : r.picked < 0);

/**
 * 出題画面。上端の帯（× ／ 進捗 ／ 位置）と下端（確定 → 判定シート）は全形式で共通。中央だけが形式で変わる。
 * 次の問題へは、旧い問題が左へ抜け、新しい問題が右から入る（spring-slow 410ms、r2-04 §2）。
 */
export function QuizScreen({ idx, sample, session, bookmarks, onAnswer, onAdvance, onQuit, onToggleBookmark }: Props) {
  const qid = session.qids[session.index];
  const q = idx.questions.get(qid)!;
  const result = session.results[qid];
  const judged = !!result;
  const [draft, setDraft] = useState<Response>(() => result?.response ?? emptyResponse(q));
  const [leaving, setLeaving] = useState<{ qid: string; key: number } | null>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  const [footH, setFootH] = useState(96);

  // 問題が変わったら下書きを作り直す
  const lastQid = useRef(qid);
  if (lastQid.current !== qid) {
    lastQid.current = qid;
    setDraft(session.results[qid]?.response ?? emptyResponse(q));
  }

  // 下端（確定 or 判定シート）の高さぶん、本文の下に余白を取る＝シートの下に問題が隠れても、スクロールで必ず見られる
  useLayoutEffect(() => {
    const el = footRef.current;
    if (!el) return;
    const measure = () => {
      const sheet = document.querySelector<HTMLElement>('[aria-labelledby="fb-title"]');
      setFootH(Math.max(el.offsetHeight, sheet?.offsetHeight ?? 0));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const sheet = document.querySelector<HTMLElement>('[aria-labelledby="fb-title"]');
    if (sheet) ro.observe(sheet);
    return () => ro.disconnect();
  }, [judged, qid]);

  // 判定後：正解（と自分の回答）のタイルがシートの下に隠れていたら、シートの上に見えるところまで送る（S2）
  const curRef = useRef<HTMLDivElement>(null);
  const revealed = useRef<string | null>(null);
  useEffect(() => {
    if (!judged || revealed.current === qid) return;
    const sheet = document.querySelector<HTMLElement>('[aria-labelledby="fb-title"]');
    const root = curRef.current;
    if (!sheet || !root || footH < sheet.offsetHeight - 1) return; // 下の余白がシートの高さに追いつくのを待つ
    const id = requestAnimationFrame(() => {
      revealed.current = qid;
      const marks = [...root.querySelectorAll<HTMLElement>('[data-state="correct"],[data-state="missed"],[data-state="wrong"]')];
      if (marks.length === 0) return;
      const top = Math.min(...marks.map((m) => m.getBoundingClientRect().top));
      const bottom = Math.max(...marks.map((m) => m.getBoundingClientRect().bottom));
      const limit = window.innerHeight - sheet.offsetHeight - 12;
      const topbar = (document.querySelector('header')?.getBoundingClientRect().bottom ?? 56) + 8;
      if (bottom <= limit) return;
      const dy = Math.min(bottom - limit, Math.max(0, top - topbar));
      if (dy <= 0) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollBy({ top: dy, behavior: reduce ? 'auto' : 'smooth' });
    });
    return () => cancelAnimationFrame(id);
  }, [judged, qid, footH]);

  const submit = useCallback(() => {
    if (judged || !canSubmit(q, draft)) return;
    onAnswer(qid, draft, gradeOf(q, draft));
  }, [judged, q, draft, qid, onAnswer]);

  const skip = useCallback(() => {
    if (judged) return;
    const r = emptyResponse(q);
    onAnswer(qid, r, gradeOf(q, r));
  }, [judged, q, qid, onAnswer]);

  const next = useCallback(() => {
    const isLast = session.index >= session.qids.length - 1;
    if (!isLast) setLeaving({ qid, key: Date.now() });
    window.scrollTo({ top: 0 });
    onAdvance();
  }, [session.index, session.qids.length, qid, onAdvance]);

  const toggle = useCallback(
    (orig: number) => {
      setDraft((d) => {
        if (d.format === 'multi') return { format: 'multi', picked: d.picked.includes(orig) ? d.picked.filter((x) => x !== orig) : [...d.picked, orig] };
        if (d.format === 'single' || d.format === 'photo') return { format: d.format, picked: orig };
        return d;
      });
    },
    [],
  );

  // キーボード：1〜9 で選ぶ、Enter で確定／次へ
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest('[role="dialog"]')) return;
      if (e.key === 'Enter' && !(t.tagName === 'BUTTON' && t !== document.body)) {
        e.preventDefault();
        if (judged) next();
        else submit();
        return;
      }
      if (!judged && /^[1-9]$/.test(e.key)) {
        const pos = Number(e.key) - 1;
        const perm = session.perms[qid];
        if (pos >= perm.length) return;
        if (q.format === 'order') {
          const orig = perm[pos];
          setDraft((d) => (d.format === 'order' && !d.sequence.includes(orig) ? { format: 'order', sequence: [...d.sequence, orig] } : d));
        } else toggle(perm[pos]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [judged, next, submit, toggle, session.perms, qid, q.format]);

  const answered = Object.keys(session.results).length;
  const total = session.qids.length;
  const isLast = session.index >= total - 1;
  const leavingQ = leaving ? idx.questions.get(leaving.qid) : undefined;

  return (
    <div className={s.screen}>
      <header className={s.top} data-scrolled={scrolled || undefined}>
        <div className={s.topInner}>
          <button type="button" className={s.quit} onClick={onQuit} aria-label="中断してホームへ（続きから再開できます）">
            <X aria-hidden="true" />
          </button>
          <ProgressBar value={answered} max={total} label={`${total}問中 ${answered}問 回答済み`} variant="battery" />
          <span className={s.pos + ' num'}>
            <span aria-hidden="true"><b>{session.index + 1}</b> / {total}</span>
            <span className="visually-hidden">{total}問中 {session.index + 1}問目</span>
          </span>
        </div>
      </header>

      <main className={s.main} style={{ paddingBottom: footH + 24 }}>
        <div className={s.stage}>
          {leaving && leavingQ && (
            <div key={leaving.key} className={s.leaving} aria-hidden="true" onAnimationEnd={() => setLeaving(null)}>
              <QuestionBody
                q={leavingQ}
                idx={idx}
                sample={sample}
                perm={session.perms[leaving.qid]}
                response={session.results[leaving.qid]?.response ?? emptyResponse(leavingQ)}
                judged
                onChange={() => {}}
                headingId="leaving-ask"
              />
            </div>
          )}
          <div key={qid} ref={curRef} className={leaving ? s.entering : s.current}>
            <QuestionBody q={q} idx={idx} sample={sample} perm={session.perms[qid]} response={draft} judged={judged} onChange={setDraft} onToggle={toggle} headingId="q-ask" />
          </div>
        </div>
      </main>

      <div ref={footRef} className={s.foot} data-hidden={judged || undefined}>
        <div className={s.footInner}>
          <Button variant="secondary" size="lg" onClick={skip} disabled={judged} className={s.skip}>
            わからない
          </Button>
          <Button variant="primary" onClick={submit} disabled={judged || !canSubmit(q, draft)} className={s.submit}>
            確定する
          </Button>
        </div>
      </div>

      {judged && (
        <FeedbackSheet
          key={qid}
          q={q}
          grade={{ verdict: result.verdict, hits: result.hits, total: result.total }}
          products={idx.products}
          bookmarked={bookmarks.has(qid)}
          onBookmark={() => onToggleBookmark(qid)}
          onNext={next}
          isLast={isLast}
          skipped={isEmpty(result.response)}
        />
      )}
    </div>
  );
}

function QuestionBody({
  q, idx, sample, perm, response, judged, onChange, onToggle, headingId,
}: {
  q: Question; idx: DataIndex; sample: boolean; perm: number[]; response: Response; judged: boolean;
  onChange: (r: Response) => void; onToggle?: (orig: number) => void; headingId: string;
}) {
  const fieldName = idx.fields.get(q.field)?.name ?? '';
  const product = q.stem.productId ? idx.products.get(q.stem.productId) : undefined;
  const toggle = onToggle ?? (() => {});
  const picked = new Set(response.format === 'multi' ? response.picked : response.format === 'order' ? [] : response.picked >= 0 ? [response.picked] : []);
  return (
    <div className={s.body}>
      <Stem q={q} fieldName={fieldName} product={product} sample={sample} headingId={headingId} />
      <div className={s.answers}>
        {(q.format === 'single' || q.format === 'multi') && <ChoiceList q={q} perm={perm} picked={picked} judged={judged} onToggle={toggle} labelledBy={headingId} />}
        {q.format === 'photo' && <PhotoChoiceGrid q={q} perm={perm} picked={picked} judged={judged} onToggle={toggle} labelledBy={headingId} products={idx.products} />}
        {q.format === 'order' && response.format === 'order' && (
          <OrderBuilder q={q} perm={perm} sequence={response.sequence} judged={judged} onChange={(seq) => onChange({ format: 'order', sequence: seq })} labelledBy={headingId} />
        )}
      </div>
    </div>
  );
}
