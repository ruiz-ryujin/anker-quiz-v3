import { useMemo, useState } from 'react';
import type { Dataset } from '../lib/types.ts';
import { batteryCells, isMastered, type Progress } from '../lib/progress.ts';
import { Button } from '../components/Button.tsx';
import { Battery } from '../components/Battery.tsx';
import { ScreenFrame } from '../components/ScreenFrame.tsx';
import { chapterLabel } from './Home.tsx';
import s from './Setup.module.css';

interface Props {
  data: Dataset;
  progress: Progress;
  categoryId: string;
  onBack: () => void;
  onStart: (opts: { category: string; field?: string; count: number }) => void;
}

/**
 * 章を選んだ後の1画面（＝章の中）で、分野と問題数を決める（現行の3タップ → 1画面、W7）。
 * 上に章の進み具合（電池＋覚えた数）。分野に category があれば、その章の分野だけを出す（2026-12-19）。
 * 問題が0問の分野は無効＋理由を表示。問題数は「ある数」までだけ出す。
 */
export function Setup({ data, progress, categoryId, onBack, onStart }: Props) {
  const ci = data.categories.findIndex((c) => c.id === categoryId);
  const cat = data.categories[ci];
  const inCat = data.questions.filter((q) => q.category === categoryId);
  const [field, setField] = useState<string | undefined>(undefined);
  const pool = field ? inCat.filter((q) => q.field === field) : inCat;
  const options = useMemo(() => {
    const base = [10, 20, 30].filter((n) => n < pool.length);
    return [...base.map((n) => ({ n, label: `${n}問` })), { n: pool.length, label: `全${pool.length}問` }];
  }, [pool.length]);
  const [count, setCount] = useState(10);
  // S6：問題がある分野だけをタイルで出し、0問の分野は1行の注記にまとめる
  const mine = data.fields.filter((f) => (f.category ?? categoryId) === categoryId);
  const withQs = mine.filter((f) => inCat.some((q) => q.field === f.id));
  const empty = mine.filter((f) => !inCat.some((q) => q.field === f.id));
  const chosen = options.find((o) => o.n === count) ?? options[0];
  const masteredAll = inCat.filter((q) => isMastered(progress.records[q.id])).length;

  return (
    <ScreenFrame
      title={`${chapterLabel(ci)} ${cat.name}`}
      onBack={onBack}
      backLabel="ホームへ戻る"
      footer={<Button block disabled={pool.length === 0} onClick={() => onStart({ category: categoryId, field, count: chosen.n })}>はじめる（<span className="num">{chosen.n}</span>問）</Button>}
    >
      <div className={s.chapter}>
        <span className={s.chText}>
          <span className={s.chLabel}>{chapterLabel(ci)} ・ <span className="num">{withQs.length}</span>分野 ・ <span className="num">{inCat.length}</span>問</span>
          <span className={s.chCount}>覚えた <b className="num">{masteredAll}</b> <span className="num">/ {inCat.length}</span> 問</span>
        </span>
        <Battery cells={batteryCells(masteredAll, inCat.length)} size="lg" label={`${chapterLabel(ci)}の覚えた度 ${masteredAll} / ${inCat.length} 問`} />
      </div>

      <section className={s.section} aria-labelledby="field-title">
        <h2 id="field-title" className={s.h2}>分野</h2>
        <div className={s.fields} role="radiogroup" aria-labelledby="field-title">
          <FieldOption label="すべての分野" n={inCat.length} cells={batteryCells(masteredAll, inCat.length)} checked={field === undefined} onSelect={() => setField(undefined)} />
          {withQs.map((f) => {
            const qs = inCat.filter((q) => q.field === f.id);
            const m = qs.filter((q) => isMastered(progress.records[q.id])).length;
            return <FieldOption key={f.id} label={f.name} n={qs.length} cells={batteryCells(m, qs.length)} checked={field === f.id} onSelect={() => setField(f.id)} />;
          })}
        </div>
        {empty.length > 0 && (
          <p className={s.emptyNote}>
            <span className={s.emptyLabel}>まだ問題がない分野</span>
            {empty.map((f) => f.name).join('、')}
          </p>
        )}
      </section>

      <section className={s.section} aria-labelledby="count-title">
        <h2 id="count-title" className={s.h2}>問題数</h2>
        <div className={s.segment} role="radiogroup" aria-labelledby="count-title">
          {options.map((o) => (
            <button key={o.label} type="button" role="radio" aria-checked={chosen.n === o.n} className={s.seg} onClick={() => setCount(o.n)}>
              <span className="num">{o.label}</span>
            </button>
          ))}
        </div>
        <p className={s.hint}>出題の順番は毎回シャッフルされます。</p>
      </section>
    </ScreenFrame>
  );
}

function FieldOption({ label, n, cells, checked, onSelect }: { label: string; n: number; cells: number; checked: boolean; onSelect: () => void }) {
  const disabled = n === 0;
  return (
    <button type="button" role="radio" aria-checked={checked} aria-disabled={disabled || undefined} className={s.field} onClick={() => !disabled && onSelect()}>
      <span className={s.radio} aria-hidden="true" />
      <span className={s.fieldName}>{label}</span>
      {disabled ? <span className={s.none}>0問</span> : (
        <>
          <Battery cells={cells} size="sm" label={`${label}の覚えた度`} />
          <span className={s.n + ' num'}>{n}問</span>
        </>
      )}
    </button>
  );
}
