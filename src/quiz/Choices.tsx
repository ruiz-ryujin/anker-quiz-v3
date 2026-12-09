import { Check, X } from 'lucide-react';
import type { MultiQuestion, PhotoQuestion, Product, SingleQuestion } from '../lib/types.ts';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { ProductName } from '../components/ProductName.tsx';
import { RichText } from '../components/Glossary.tsx';
import s from './Choices.module.css';

export type TileState = 'idle' | 'selected' | 'correct' | 'wrong' | 'missed' | 'dim';

/** 判定前後の見た目の状態（W5：正解＝✓緑、不正解＝×赤、選択中＝塗りの番号（充電色）） */
export function tileState(orig: number, picked: Set<number>, correct: Set<number>, judged: boolean): TileState {
  if (!judged) return picked.has(orig) ? 'selected' : 'idle';
  if (correct.has(orig)) return picked.has(orig) ? 'correct' : picked.size > 0 && correct.size === 1 ? 'correct' : 'missed';
  if (picked.has(orig)) return 'wrong';
  return 'dim';
}

function Badge({ state, n, multi }: { state: TileState; n: number; multi: boolean }) {
  return (
    <span className={s.badge} data-shape={multi ? 'square' : 'round'} aria-hidden="true">
      {state === 'correct' || state === 'missed' ? <Check strokeWidth={3} /> : state === 'wrong' ? <X strokeWidth={3} /> : state === 'selected' && multi ? <Check strokeWidth={3} /> : <span className="num">{n}</span>}
    </span>
  );
}

const stateText: Record<TileState, string> = { idle: '', selected: '', correct: '（正解）', wrong: '（あなたの回答・不正解）', missed: '（正解・選んでいない）', dim: '' };

interface ListProps {
  q: SingleQuestion | MultiQuestion;
  perm: number[];
  picked: Set<number>;
  judged: boolean;
  onToggle: (orig: number) => void;
  labelledBy: string;
}

/** 文字の選択肢（1つ選ぶ／複数選ぶ）。縦一列のタイル */
export function ChoiceList({ q, perm, picked, judged, onToggle, labelledBy }: ListProps) {
  const multi = q.format === 'multi';
  const correct = new Set(q.format === 'multi' ? q.answers : [q.answer]);
  return (
    <div className={s.list} role={multi ? 'group' : 'radiogroup'} aria-labelledby={labelledBy}>
      {perm.map((orig, i) => {
        const st = tileState(orig, picked, correct, judged);
        return (
          <button
            key={orig}
            type="button"
            className={s.tile}
            data-state={st}
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={picked.has(orig)}
            aria-disabled={judged || undefined}
            onClick={() => !judged && onToggle(orig)}
          >
            <Badge state={st} n={i + 1} multi={multi} />
            <span className={s.text}>
              <RichText text={q.choices[orig]} glossary={false} />
              {stateText[st] && <span className="visually-hidden">{stateText[st]}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 写真つきの商品から1つ選ぶ。2×2（PC は 4 列） */
export function PhotoChoiceGrid({ q, perm, picked, judged, onToggle, labelledBy, products }: Omit<ListProps, 'q'> & { q: PhotoQuestion; products: Map<string, Product> }) {
  const correct = new Set([q.answer]);
  return (
    <div className={s.grid} role="radiogroup" aria-labelledby={labelledBy}>
      {perm.map((orig, i) => {
        const p = products.get(q.choices[orig])!;
        const st = tileState(orig, picked, correct, judged);
        return (
          <button
            key={orig}
            type="button"
            className={[s.tile, s.photoTile].join(' ')}
            data-state={st}
            role="radio"
            aria-checked={picked.has(orig)}
            aria-disabled={judged || undefined}
            onClick={() => !judged && onToggle(orig)}
          >
            <Badge state={st} n={i + 1} multi={false} />
            <ProductPhoto src={p.image} alt="" size="fill" priority />
            <span className={s.photoName}>
              <ProductName name={p.name} variant="compact" />
              {stateText[st] && <span className="visually-hidden">{stateText[st]}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
