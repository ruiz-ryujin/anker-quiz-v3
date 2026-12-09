import { ChartColumn, ChevronRight, CircleCheck } from 'lucide-react';
import { ADVICE, pct, type Advice, type FieldStat } from '../lib/weakness.ts';
import type { HistorySourceKind } from '../lib/history.ts';
import { NoBreakWords as J } from '../components/ProductName.tsx';
import { useCountUp } from '../lib/boot.ts';
import s from './ReviewAdvice.module.css';

/**
 * ホーム：分野別の正答率から「復習した方がいい分野」を出す（2026-12-09 本人指示。旧「今週の学習」の置き換え）。
 * 3つの状態：review（低い順に最大3分野）／all-good（全分野 80% 以上）／no-data（どの分野も5問未満）。
 * 正答率の数字は赤くしない（責める色にしない）。メーターは青＝進んだ量、80% の目安線を墨で引く。
 */
export function ReviewAdvice({ advice, source, onReviewField, intro, introDelay = 0 }: {
  advice: Advice; source: HistorySourceKind; onReviewField: (field: string) => void;
  /** ホームの登場中（'hold'／'play'）は、正答率の数字を 0 から数え上げ、メーターを左から満たす */
  intro?: 'hold' | 'play'; introDelay?: number;
}) {
  const goal = pct(ADVICE.goodRate);
  return (
    <section className={s.section} aria-labelledby="advice-title">
      <div className={s.head}>
        <h2 id="advice-title" className={s.h2}>復習した方がいい分野</h2>
        {source === 'sample' && <span className={s.sampleTag}>サンプルの履歴</span>}
      </div>

      {advice.kind === 'review' && (
        <>
          <ul className={s.list}>
            {advice.weak.map((f, i) => (
              <li key={f.field}>
                <button type="button" className={s.row} data-first={i === 0 || undefined} onClick={() => onReviewField(f.field)}
                  aria-label={`${f.name}を復習する。正答率 ${pct(f.rate)}%、直近 ${f.attempts}問中 ${f.correct}問 正解`}>
                  <span className={s.text}>
                    <span className={s.name}>{f.name}</span>
                    <span className={s.sub}>直近 <span className="num">{f.attempts}</span>問中 <span className="num">{f.correct}</span>問 正解</span>
                  </span>
                  <RateMeter stat={f} goal={goal} intro={intro} delay={introDelay + i * 70} />
                  <ChevronRight className={s.chev} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <p className={s.hint}>
            <J text={`直近${ADVICE.window}問の正答率が${goal}%に届かない分野を、低い順に出しています。${advice.more > 0 ? `ほかに${advice.more}分野。` : ''}`} />
          </p>
          <Pending list={advice.pending} />
        </>
      )}

      {advice.kind === 'all-good' && (
        <>
          <div className={s.good}>
            <span className={s.goodIcon} aria-hidden="true"><CircleCheck /></span>
            <div className={s.boxText}>
              <p className={s.boxTitle}><J text={`どの分野も正答率${goal}%以上です`} /></p>
              <p className={s.boxSub}>
                <J text={`いちばん低いのは${advice.lowest.name}（${pct(advice.lowest.rate)}%）。この調子で、新しい問題に進みましょう。`} />
              </p>
            </div>
          </div>
          <button type="button" className={s.quiet} onClick={() => onReviewField(advice.lowest.field)}>
            {advice.lowest.name}を念のため復習する <ChevronRight aria-hidden="true" />
          </button>
          <Pending list={advice.pending} />
        </>
      )}

      {advice.kind === 'no-data' && (
        <div className={s.empty}>
          <span className={s.emptyIcon} aria-hidden="true"><ChartColumn /></span>
          <div className={s.boxText}>
            <p className={s.boxTitle}>まだ判定できません</p>
            <p className={s.boxSub}>
              <J text={`1つの分野で${ADVICE.minAttempts}問以上解くと、正答率の低い分野をここに出します。${advice.nearest ? `いちばん近いのは${advice.nearest.name}で、あと${advice.need}問です。` : ''}`} />
            </p>
          </div>
        </div>
      )}
    </section>
  );
}

function RateMeter({ stat, goal, intro, delay }: { stat: FieldStat; goal: number; intro?: 'hold' | 'play'; delay: number }) {
  const v = pct(stat.rate);
  const shown = useCountUp(v, intro, delay);
  return (
    <span className={s.rate} aria-hidden="true">
      <span className={s.rateNum + ' num'}>{shown}<small>%</small></span>
      <span className={s.meter}>
        {v > 0 && <span className={s.fill} data-grow="" style={{ width: `${v}%`, '--grow-delay': `${delay}ms` } as React.CSSProperties} />}
        <span className={s.goal} style={{ left: `${goal}%` }} />
      </span>
    </span>
  );
}

function Pending({ list }: { list: FieldStat[] }) {
  if (list.length === 0) return null;
  return (
    <p className={s.hint}>
      判定まであと少し：
      {list.map((f, i) => (
        <span key={f.field} className={s.chunk}>{i > 0 && '、'}{f.name}（あと <span className="num">{ADVICE.minAttempts - f.attempts}</span>問）</span>
      ))}
    </p>
  );
}
