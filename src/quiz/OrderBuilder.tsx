import { useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import type { OrderQuestion } from '../lib/types.ts';
import { useFlip } from '../lib/flip.ts';
import { RichText } from '../components/Glossary.tsx';
import s from './OrderBuilder.module.css';

interface Props {
  q: OrderQuestion;
  perm: number[];
  sequence: number[];
  judged: boolean;
  onChange: (seq: number[]) => void;
  labelledBy: string;
}

/**
 * 並び替え（W4 の解消）。下の項目をタップすると上の解答欄の末尾に積まれ、元の場所には抜け殻が残る。
 * 解答欄の項目をタップすると元の場所へ戻る。動きは FLIP（spring-fast 210ms）で「どこからどこへ」を見せる。
 * 判定後は解答欄の各行に ✓/× と正しい位置を出す。
 */
export function OrderBuilder({ q, perm, sequence, judged, onChange, labelledBy }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useFlip(ref, sequence.join(','));
  const [announce, setAnnounce] = useState('');
  const placed = new Set(sequence);
  const n = q.items.length;

  const add = (orig: number) => {
    if (judged || placed.has(orig)) return;
    const next = [...sequence, orig];
    onChange(next);
    setAnnounce(`${next.length}番目に「${q.items[orig]}」を置きました`);
  };
  const remove = (orig: number) => {
    if (judged) return;
    onChange(sequence.filter((x) => x !== orig));
    setAnnounce(`「${q.items[orig]}」を戻しました`);
  };

  return (
    <div ref={ref} className={s.wrap}>
      <div className={s.answerHead}>
        <span className={s.label}>あなたの順番</span>
        <span className={s.count + ' num'}>{sequence.length} / {n}</span>
      </div>
      <ol className={s.answer} aria-labelledby={labelledBy}>
        {Array.from({ length: n }, (_, pos) => {
          const orig = sequence[pos];
          if (orig === undefined) {
            return (
              <li key={`slot-${pos}`} className={s.slot}>
                <span className={s.pos + ' num'} aria-hidden="true">{pos + 1}</span>
                <span className="visually-hidden">{pos + 1}番目：空き</span>
              </li>
            );
          }
          const ok = orig === pos;
          const st = judged ? (ok ? 'correct' : 'wrong') : 'placed';
          return (
            <li key={`a-${orig}`} className={s.row}>
              <button type="button" className={s.item} data-state={st} data-flip-id={`i${orig}`} onClick={() => remove(orig)} aria-disabled={judged || undefined}>
                <span className={s.pos + ' num'} aria-hidden="true">
                  {judged ? ok ? <Check strokeWidth={3} /> : <X strokeWidth={3} /> : pos + 1}
                </span>
                <span className={s.text}>
                  <span className="visually-hidden">{pos + 1}番目：</span>
                  <span><RichText text={q.items[orig]} glossary={false} /></span>
                  {judged && !ok && <span className={s.fix}>正しくは {orig + 1} 番目</span>}
                  {judged && <span className="visually-hidden">{ok ? '（正しい位置）' : '（違う位置）'}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      {!judged && (
        <>
          <div className={s.bankHead}>
            <span className={s.label}>タップして上に積む</span>
            {sequence.length > 0 && (
              <button type="button" className={s.reset} onClick={() => { onChange([]); setAnnounce('並べ直します'); }}>
                やり直す
              </button>
            )}
          </div>
          <ul className={s.bank}>
            {perm.map((orig) => (
              <li key={`b-${orig}`} className={s.row}>
                {placed.has(orig) ? (
                  <span className={s.ghost} aria-hidden="true">
                    <RichText text={q.items[orig]} glossary={false} />
                  </span>
                ) : (
                  <button type="button" className={s.item} data-state="bank" data-flip-id={`i${orig}`} onClick={() => add(orig)}>
                    <span className={s.text}><span><RichText text={q.items[orig]} glossary={false} /></span></span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="visually-hidden" aria-live="polite">{announce}</p>
    </div>
  );
}
