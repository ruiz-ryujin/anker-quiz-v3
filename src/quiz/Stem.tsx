import type { Product, Question } from '../lib/types.ts';
import { instruction } from '../lib/quiz.ts';
import { RichText } from '../components/Glossary.tsx';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { ProductName } from '../components/ProductName.tsx';
import s from './Stem.module.css';

/** 問題文：指示（形式の動詞）＋分野 → 状況（引用、細字）→ 問い（太字、主役）→ 問題の商品 */
export function Stem({ q, fieldName, product, sample, headingId }: { q: Question; fieldName: string; product?: Product; sample: boolean; headingId: string }) {
  return (
    <div className={s.stem}>
      <div className={s.meta}>
        <span className={s.instruction}>{instruction(q)}</span>
        <span className={s.field}>{fieldName}</span>
        {sample && <span className={s.sample} title="サンプルのダミー問題です">サンプル</span>}
      </div>
      {q.stem.situation && (
        <blockquote className={s.quote}>
          {q.stem.speaker && <span className={s.speaker}>{q.stem.speaker}</span>}
          <p><RichText text={q.stem.situation} /></p>
        </blockquote>
      )}
      <h1 className={s.ask} id={headingId} tabIndex={-1}>
        <RichText text={q.stem.ask} />
      </h1>
      {product && (
        <div className={s.product}>
          <ProductPhoto src={product.image} alt={product.name} size="md" priority />
          <ProductName name={product.name} />
        </div>
      )}
    </div>
  );
}
