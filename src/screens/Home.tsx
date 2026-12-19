import { Bookmark, ChevronRight, Clock, Info, RotateCcw } from 'lucide-react';
import type { Dataset } from '../lib/types.ts';
import type { DataIndex } from '../lib/data.ts';
import { batteryCells, dueForReview, isMastered, stillWrong, type Progress } from '../lib/progress.ts';
import type { Advice } from '../lib/weakness.ts';
import type { HistorySourceKind } from '../lib/history.ts';
import { ReviewAdvice } from './ReviewAdvice.tsx';
import { NoBreakWords as J } from '../components/ProductName.tsx';
import { APP_DISCLAIMER } from '../lib/config.ts';
import { Button } from '../components/Button.tsx';
import { Battery } from '../components/Battery.tsx';
import { ProgressBar } from '../components/ProgressBar.tsx';
import { Wordmark } from '../components/Wordmark.tsx';
import { ThemeToggle } from '../components/ThemeToggle.tsx';
import { INTRO_TIMING, useHomeIntro } from '../lib/boot.ts';
import { useEffect } from 'react';
import s from './Home.module.css';

interface Props {
  data: Dataset;
  idx: DataIndex;
  progress: Progress;
  now: number;
  onContinue: () => void;
  /** 章が1つだけ問題を持つ時はその章の id（「第1章から10問」）。無ければすべてから */
  onQuickStart: (category?: string) => void;
  onOpenCategory: (id: string) => void;
  /** 問題がまだない章（準備中）を押した時。画面は移らず、知らせるだけ */
  onSoonCategory: (id: string) => void;
  onOpenReview: () => void;
  /** 分野別の正答率から決めた「復習した方がいい分野」（lib/weakness.ts） */
  advice: Advice;
  historySource: HistorySourceKind;
  onReviewField: (field: string) => void;
}

/** 前にホームで見せた分野ごとの電池のセル数（戻った時に「増えた分だけ」充電して見せる） */
const seenCells: Record<string, number> = {};

/** 登場の段（下から順に入る）。段ごとに INTRO_TIMING.step ずつ遅れる。上限 maxStep */
const stage = (i: number) => ({ '--i': Math.min(i, INTRO_TIMING.maxStep) }) as React.CSSProperties;

/** 章の呼び名。categories の並び順がそのまま章の番号（types.ts の Category） */
export const chapterLabel = (i: number) => `第${i + 1}章`;

/**
 * ホーム（W7 の解消）。主役は「続きから」（無ければ「まずは10問」）。
 * スマホ：主役 → 章（2026-12-19 本人指示「第1章のように章で分けて」）→ 復習した方がいい分野 → 問題ごとの復習。
 * PC：左列に主役と復習、右列に章。旧「今週の学習」は 2026-12-09 本人指示で廃止。
 * 区切りは余白と細線。青い面は主役の1枚だけ（SaaS カードキットを避ける、design-plan §1-7）。
 */
export function Home({ data, idx, progress, now, onContinue, onQuickStart, onOpenCategory, onSoonCategory, onOpenReview, advice, historySource, onReviewField }: Props) {
  const due = dueForReview(progress.records, idx.ids, now);
  const wrong = stillWrong(progress.records, idx.ids);
  const marks = progress.bookmarks.filter((id) => idx.ids.has(id));
  const reviewCount = new Set([...due, ...wrong, ...marks]).size;
  const session = progress.session && progress.session.qids.every((id) => idx.ids.has(id)) ? progress.session : null;
  const total = data.questions.length;
  const quick = Math.min(10, total);

  // 登場アニメーション（2026-12-09）：起動直後の初回だけ、上から順にふわっと入る（lib/boot.ts）。
  // 2回目以降のホームは画面遷移（View Transition）だけにして、増えた電池のセルだけ充電して見せる。
  const intro = useHomeIntro();
  const cellsOf = data.categories.map((c, i) => {
    const qs = data.questions.filter((q) => q.category === c.id);
    const mastered = qs.filter((q) => isMastered(progress.records[q.id])).length;
    const fields = new Set(qs.map((q) => q.field)).size;
    return { c, i, qs, mastered, fields, cells: batteryCells(mastered, qs.length) };
  });
  // 問題がある章が1つだけなら、主役の「10問」はその章から（今は第2章が準備中なので「第1章から」）
  const live = cellsOf.filter((x) => x.qs.length > 0);
  const only = live.length === 1 ? live[0] : undefined;
  // 登場の段：主役 2 → 章の見出し 3 → 章 4.. → 注記 → 復習した方がいい分野 → 問題ごとの復習
  const afterCh = 4 + cellsOf.length + 1;
  useEffect(() => {
    for (const x of cellsOf) seenCells[x.c.id] = x.cells;
  });

  return (
    <div className={s.page} data-intro={intro}>
      <header className={s.header}>
        <div className={s.headerInner + ' ' + s.reveal} style={stage(0)}>
          <Wordmark />
          <ThemeToggle />
        </div>
      </header>

      <main className={s.main}>
        {data.meta.sample && (
          <p className={s.sampleNote + ' ' + s.reveal} style={stage(1)}>
            <Info aria-hidden="true" />
            <span><J text="サンプルのダミー問題で表示しています。本番の問題は店長が作成します。" /></span>
          </p>
        )}

        <div className={s.columns}>
          {session ? (
            <section className={s.hero + ' ' + s.reveal} style={stage(2)} aria-labelledby="hero-title">
              <p className={s.heroKicker}>続きから</p>
              <h1 id="hero-title" className={s.heroTitle}>{session.title}</h1>
              <div className={s.heroProgress}>
                <ProgressBar value={Object.keys(session.results).length} max={session.qids.length} label="このセットの進み具合" tone="onHero" />
                <span className={s.heroCount + ' num'}>
                  <b>{Object.keys(session.results).length}</b> / {session.qids.length} 問
                </span>
              </div>
              <Button block variant="onHero" onClick={onContinue}>続ける</Button>
            </section>
          ) : (
            <section className={s.hero + ' ' + s.reveal} style={stage(2)} aria-labelledby="hero-title">
              <p className={s.heroKicker}>{progress.days.length === 0 ? 'はじめての1セット' : '今日の1セット'}</p>
              <h1 id="hero-title" className={s.heroTitle}>
                {only ? chapterLabel(only.i) : 'すべての章'}から <span className="num">{Math.min(quick, only?.qs.length ?? quick)}</span> 問
              </h1>
              <p className={s.heroNote}><J text="1問ずつ答えて、すぐに正解と理由を確かめます。途中でやめても続きから再開できます。" /></p>
              <Button block variant="onHero" onClick={() => onQuickStart(only?.c.id)} disabled={total === 0}>はじめる</Button>
            </section>
          )}

          <section className={s.chapters} aria-labelledby="ch-title">
            <div className={s.catHead + ' ' + s.reveal} style={stage(3)}>
              <h2 id="ch-title" className={s.h2}>章から選ぶ</h2>
              <span className={s.legend}><Battery cells={2} size="sm" label="電池の例" /> 覚えた度</span>
            </div>
            <ul className={s.cats}>
              {cellsOf.map(({ c, i, qs, mastered, fields, cells }) => {
                const prev = seenCells[c.id];
                const chargeFrom = !intro && prev !== undefined && cells > prev ? prev : undefined;
                const soon = qs.length === 0;
                return (
                  <li key={c.id} className={s.reveal} style={stage(4 + i)}>
                    {/* 準備中の章も押せる（押すと「準備中」と知らせるだけ。無反応にしない、2026-12-19 4視点で決定） */}
                    <button type="button" className={s.chapter} data-soon={soon || undefined} aria-disabled={soon || undefined}
                      onClick={() => (soon ? onSoonCategory(c.id) : onOpenCategory(c.id))}>
                      <span className={s.chNum + ' num'} aria-hidden="true">{i + 1}</span>
                      <span className={s.catText}>
                        <span className={s.chLabel}>{chapterLabel(i)}{!soon && <> ・ <span className="num">{fields}</span>分野 ・ <span className="num">{qs.length}</span>問</>}</span>
                        <span className={s.catName}>{c.name}</span>
                        <span className={s.catSub}>{soon ? '資料が届いたら問題を追加します' : c.description}</span>
                      </span>
                      {soon ? (
                        <span className={s.soonTag}><Clock aria-hidden="true" />準備中</span>
                      ) : (
                        <span className={s.catMeta}>
                          <Battery cells={cells} chargeFrom={chargeFrom} label={`${chapterLabel(i)}の覚えた度 ${mastered} / ${qs.length} 問`} />
                          <span className={s.catCount + ' num'} aria-hidden="true">{mastered} / {qs.length}</span>
                        </span>
                      )}
                      {!soon && <ChevronRight className={s.chev} aria-hidden="true" />}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className={s.hint + ' ' + s.reveal} style={stage(4 + cellsOf.length)}><J text="電池は、2回続けて正解した問題の割合で満ちます。" /></p>
          </section>

          <div className={s.advice + ' ' + s.reveal} style={stage(afterCh)}>
            <ReviewAdvice advice={advice} source={historySource} onReviewField={onReviewField} intro={intro} introDelay={Math.min(afterCh, INTRO_TIMING.maxStep) * INTRO_TIMING.step + INTRO_TIMING.fillDelay} />
          </div>

          <section className={s.section + ' ' + s.review + ' ' + s.reveal} style={stage(afterCh + 1)} aria-labelledby="review-title">
            <h2 id="review-title" className={s.h2}>問題ごとの復習</h2>
            <button type="button" className={s.row} onClick={onOpenReview} disabled={reviewCount === 0}>
              <span className={s.rowIcon} aria-hidden="true"><RotateCcw /></span>
              <span className={s.rowText}>
                <span className={s.rowTitle}>{due.length > 0 ? '今日の復習' : '間違えた・チェックした問題'}</span>
                <span className={s.rowSub}>
                  {reviewCount === 0 ? <J text="まだありません。解いた問題から自動で集まります" /> : due.length > 0 ? `期限が来た問題 ${due.length} 問` : `間違えたまま ${wrong.length} 問・チェック ${marks.length} 問`}
                </span>
              </span>
              {reviewCount > 0 && <span className={s.count + ' num'}>{reviewCount}</span>}
              <ChevronRight className={s.chev} aria-hidden="true" />
            </button>
            {marks.length > 0 && (
              <p className={s.hint}><Bookmark aria-hidden="true" /> チェックした問題 {marks.length} 問も復習に入ります</p>
            )}
          </section>
        </div>
      </main>

      <footer className={s.footer}>
        <p>{APP_DISCLAIMER}</p>
        <p className={s.version}>データ：{data.meta.title}（{data.meta.version}）</p>
      </footer>
    </div>
  );
}
