import { ArrowRight, Check, X } from 'lucide-react';
import type { DataIndex } from '../lib/data.ts';
import { batteryCells, isMastered, type Progress, type SavedSession } from '../lib/progress.ts';
import { correctLabel } from '../lib/quiz.ts';
import { Button } from '../components/Button.tsx';
import { Battery } from '../components/Battery.tsx';
import { ScreenFrame } from '../components/ScreenFrame.tsx';
import { RichText } from '../components/Glossary.tsx';
import s from './Result.module.css';

interface Props {
  idx: DataIndex;
  session: SavedSession;
  progress: Progress;
  onRetry: (qids: string[]) => void;
  onAgain: () => void;
  onHome: () => void;
}

/**
 * 結果。主役は「次に覚える n 問」（正答率の大数字ではない。Shute 2008／r2-01 §2-3）。
 * 電池（覚えた度）の増減を分野ごとに見せる（mikan の差分表示、r2-01 §1-4）。数字はカウントアップしない。
 */
export function Result({ idx, session, progress, onRetry, onAgain, onHome }: Props) {
  const ids = session.qids.filter((id) => session.results[id]);
  const toLearn = ids.filter((id) => session.results[id].verdict !== 'correct');
  const correct = ids.length - toLearn.length;
  const fields = [...new Set(session.qids.map((id) => idx.questions.get(id)!.field))];
  const pname = (id: string) => idx.products.get(id)?.name ?? id;

  return (
    <ScreenFrame
      title="結果"
      footer={
        <>
          <Button variant="secondary" onClick={onHome}>ホームへ</Button>
          {toLearn.length > 0 ? (
            <Button onClick={() => onRetry(toLearn)}>もう一度（<span className="num">{toLearn.length}</span>問）</Button>
          ) : (
            <Button onClick={onAgain}>もう1セット</Button>
          )}
        </>
      }
    >
      <section className={s.hero} aria-labelledby="result-title">
        {toLearn.length > 0 ? (
          <>
            <p className={s.kicker}>次に覚える</p>
            <h2 id="result-title" className={s.big}>
              <span className="num">{toLearn.length}</span><span className={s.unit}>問</span>
            </h2>
          </>
        ) : (
          <>
            <span className={s.allMark} aria-hidden="true"><Check strokeWidth={3.5} /></span>
            <h2 id="result-title" className={s.allTitle}>全問正解</h2>
          </>
        )}
        <p className={s.sub}>
          <span className="num">{ids.length}</span>問中 <b className="num">{correct}</b>問 正解
          {toLearn.length === 0 && '。日を空けて、もう一度復習に出します'}
        </p>
      </section>

      <section className={s.section} aria-labelledby="battery-title">
        <h3 id="battery-title" className={s.h3}>覚えた度</h3>
        <ul className={s.fields}>
          {fields.map((f) => {
            const qs = [...idx.questions.values()].filter((q) => q.field === f);
            const mastered = qs.filter((q) => isMastered(progress.records[q.id])).length;
            const oneMore = qs.filter((q) => !isMastered(progress.records[q.id]) && (progress.records[q.id]?.streak ?? 0) === 1).length;
            const after = batteryCells(mastered, qs.length);
            const before = session.startCells?.[f] ?? after;
            const name = idx.fields.get(f)?.name ?? f;
            return (
              <li key={f} className={s.fieldRow}>
                <span className={s.fieldText}>
                  <span className={s.fieldName}>{name}</span>
                  <span className={s.fieldSub}>
                    <span className={s.chunk}>覚えた <b className="num">{mastered}</b> / {qs.length} 問</span>
                    {oneMore > 0 && <span className={s.chunk}>あと1回で覚える <b className="num">{oneMore}</b> 問</span>}
                  </span>
                </span>
                {/* 変わった時だけ「前 → 今」。同じなら電池1つ（N3：空→空 を並べない） */}
                <span className={s.delta}>
                  {after !== before ? (
                    <>
                      <Battery cells={before} size="md" label={`前 ${before} / 4`} />
                      <ArrowRight aria-hidden="true" className={s.arrow} />
                      <Battery cells={after} size="md" label={`今 ${after} / 4`} chargeFrom={after > before ? before : undefined} />
                    </>
                  ) : (
                    <Battery cells={after} size="md" label={`覚えた度 ${after} / 4（変化なし）`} />
                  )}
                </span>
              </li>
            );
          })}
        </ul>
        <p className={s.hint}>2回続けて正解すると「覚えた」になり、電池が満ちていきます。</p>
      </section>

      {toLearn.length > 0 && (
        <section className={s.section} aria-labelledby="learn-title">
          <h3 id="learn-title" className={s.h3}>次に覚える問題</h3>
          <ol className={s.list}>
            {toLearn.map((id) => {
              const q = idx.questions.get(id)!;
              const r = session.results[id];
              return (
                <li key={id} className={s.item}>
                  <span className={s.itemMark} data-verdict={r.verdict} role="img" aria-label={r.verdict === 'partial' ? '一部正解' : '不正解'}><X strokeWidth={3} aria-hidden="true" /></span>
                  <div className={s.itemText}>
                    <p className={s.ask}><RichText text={q.stem.ask} glossary={false} /></p>
                    <p className={s.answer}>
                      <span className={s.answerLabel}>{q.format === 'order' ? '正しい順' : '正解'}</span>
                      {/* 商品名の途中で折れないよう、1項目ずつ塊にする（3周目：「Soundcore Space / One」の折れ） */}
                      {correctLabel(q, pname).map((t, i, all) => (
                        <span key={i} className={s.answerItem}><RichText text={t} glossary={false} />{i < all.length - 1 && (q.format === 'order' ? ' →' : '、')}</span>
                      ))}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </ScreenFrame>
  );
}
