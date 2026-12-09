import { useEffect, useRef, useState } from 'react';
import { Bookmark, BookmarkCheck, Check, ChevronDown, X } from 'lucide-react';
import type { Grade, Product, Question } from '../lib/types.ts';
import { Button } from '../components/Button.tsx';
import { RichText } from '../components/Glossary.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { ProductName } from '../components/ProductName.tsx';
import { CompareCard } from './CompareCard.tsx';
import s from './FeedbackSheet.module.css';

interface Props {
  q: Question;
  grade: Grade;
  products: Map<string, Product>;
  bookmarked: boolean;
  onBookmark: () => void;
  onNext: () => void;
  isLast: boolean;
  skipped: boolean;
}

/**
 * 判定シート（W1 の解消）。下端の確定ボタンの場所からせり上がり、問題と選択肢は動かさない。
 * 既定は要約だけ（正誤・正解・結論1行・次へ）。理由・比較・正しい順番は「続きを読む」で育つ（最大 60vh、中はスクロール）。
 * 2周目（S2）：不正解時に理由2行を既定で出すのをやめ、高さを画面の 1/3 程度に抑えた。
 * 複数選ぶ・並び替えの正解は、上のタイル側（✓ と「正しくは n 番目」）に出ているので、シートでは展開時だけ並べる。
 */
export function FeedbackSheet({ q, grade, products, bookmarked, onBookmark, onNext, isLast, skipped }: Props) {
  const correct = grade.verdict === 'correct';
  const [open, setOpen] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [fade, setFade] = useState(false);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  // シートの中がスクロールできる時だけ、下端にフェードを出す（S4：続きがあることを見せる）
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setFade(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener('scroll', update); ro.disconnect(); };
  }, [open]);

  const title = correct ? '正解' : grade.verdict === 'partial' ? '一部正解' : skipped ? '答えを確認' : '不正解';
  const ex = q.explanation;
  const exProduct = ex.productId ? products.get(ex.productId) : undefined;
  const listInMore = !correct && (q.format === 'order' || q.format === 'multi');
  const hasMore = !!(ex.body || exProduct || q.compare || listInMore);
  const tone = correct ? 'go' : 'stop';

  return (
    <section className={s.sheet} data-tone={tone} data-open={open || undefined} data-wide={(open && !!q.compare) || undefined} aria-labelledby="fb-title">
      <div className={s.inner}>
        <div className={s.head}>
          <span className={s.mark} aria-hidden="true">{correct ? <Check strokeWidth={3.5} /> : <X strokeWidth={3.5} />}</span>
          <h2 id="fb-title" ref={titleRef} tabIndex={-1} className={s.title}>
            {title}
            {grade.total !== undefined && !correct && (
              <span className={s.score + ' num'}>
                {q.format === 'order' ? `正しい位置 ${grade.hits} / ${grade.total}` : `${grade.hits} / ${grade.total} 正解`}
              </span>
            )}
          </h2>
          <button type="button" className={s.mark2} onClick={onBookmark} aria-pressed={bookmarked}>
            {bookmarked ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
            <span>{bookmarked ? 'チェック済み' : 'チェック'}</span>
          </button>
        </div>

        <div className={s.scrollWrap} data-fade={fade || undefined}>
          <div ref={scrollRef} className={s.scroll} tabIndex={open ? 0 : undefined} aria-label={open ? '解説' : undefined} role={open ? 'region' : undefined}>
            {!correct && !listInMore && <CorrectAnswer q={q} products={products} />}
            <p className={s.summary}>
              <RichText text={ex.summary} />
              {hasMore && !open && (
                <>
                  {' '}
                  <button type="button" className={s.expand} onClick={() => setOpen(true)} aria-expanded={false}>
                    {correct ? '解説を読む' : '続きを読む'}
                    <ChevronDown aria-hidden="true" />
                  </button>
                </>
              )}
            </p>
            {open && (
              <div className={s.more}>
                {listInMore && <CorrectAnswer q={q} products={products} />}
                {ex.body && <p className={s.body}><RichText text={ex.body} /></p>}
                {exProduct && (
                  <div className={s.exProduct}>
                    <ProductPhoto src={exProduct.image} alt={exProduct.name} size="sm" priority />
                    <ProductName name={exProduct.name} variant="compact" />
                  </div>
                )}
                {q.compare && <div className={s.compareSlot}><CompareCard table={q.compare} products={products} /></div>}
              </div>
            )}
          </div>
        </div>

        <Button variant={correct ? 'go' : 'neutral'} block onClick={onNext} className={s.next} data-autofocus>
          {isLast ? '結果を見る' : '次へ'}
        </Button>
      </div>
    </section>
  );
}

function CorrectAnswer({ q, products }: { q: Question; products: Map<string, Product> }) {
  if (q.format === 'photo') {
    const p = products.get(q.choices[q.answer])!;
    return (
      <div className={s.answerProduct}>
        <ProductPhoto src={p.image} alt="" size="sm" priority />
        <span className={s.answerInline}>
          <span className={s.answerLabel}>正解</span>
          <ProductName name={p.name} variant="compact" />
        </span>
      </div>
    );
  }
  if (q.format === 'order') {
    return (
      <div className={s.answer}>
        <span className={s.answerLabel}>正しい順番</span>
        <ol className={s.answerList}>
          {q.items.map((t, i) => (
            <li key={i}><span className={s.n + ' num'}>{i + 1}</span><span><RichText text={t} glossary={false} /></span></li>
          ))}
        </ol>
      </div>
    );
  }
  if (q.format === 'multi') {
    return (
      <div className={s.answer}>
        <span className={s.answerLabel}>正解は</span>
        <ul className={s.answerList}>
          {q.answers.slice().sort((a, b) => a - b).map((i) => (
            <li key={i}><span className={s.n} aria-hidden="true"><Check strokeWidth={3} /></span><span><RichText text={q.choices[i]} glossary={false} /></span></li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <p className={s.answerText}>
      <span className={s.answerLabel}>正解</span>
      <RichText text={q.choices[q.answer]} glossary={false} />
    </p>
  );
}
