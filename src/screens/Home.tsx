import { Bookmark, ChevronRight, Info, RotateCcw } from 'lucide-react';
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
import s from './Home.module.css';

interface Props {
  data: Dataset;
  idx: DataIndex;
  progress: Progress;
  now: number;
  onContinue: () => void;
  onQuickStart: () => void;
  onOpenCategory: (id: string) => void;
  onOpenReview: () => void;
  /** 分野別の正答率から決めた「復習した方がいい分野」（lib/weakness.ts） */
  advice: Advice;
  historySource: HistorySourceKind;
  onReviewField: (field: string) => void;
}

/**
 * ホーム（W7 の解消）。主役は「続きから」（無ければ「まずは10問」）。その下に「復習した方がいい分野」（分野別の正答率）、
 * 問題ごとの復習の入口、種類の一覧。旧「今週の学習」は 2026-12-09 本人指示で廃止。
 * 区切りは余白と細線。カードは主役の1枚だけ（SaaS カードキットを避ける、design-plan §1-7）。
 */
export function Home({ data, idx, progress, now, onContinue, onQuickStart, onOpenCategory, onOpenReview, advice, historySource, onReviewField }: Props) {
  const due = dueForReview(progress.records, idx.ids, now);
  const wrong = stillWrong(progress.records, idx.ids);
  const marks = progress.bookmarks.filter((id) => idx.ids.has(id));
  const reviewCount = new Set([...due, ...wrong, ...marks]).size;
  const session = progress.session && progress.session.qids.every((id) => idx.ids.has(id)) ? progress.session : null;
  const total = data.questions.length;
  const quick = Math.min(10, total);

  return (
    <div className={s.page}>
      <header className={s.header}>
        <div className={s.headerInner}>
          <Wordmark />
          <ThemeToggle />
        </div>
      </header>

      <main className={s.main}>
        {data.meta.sample && (
          <p className={s.sampleNote}>
            <Info aria-hidden="true" />
            <span><J text="サンプルのダミー問題で表示しています。本番の問題は店長が作成します。" /></span>
          </p>
        )}

        <div className={s.columns}>
          <div className={s.colMain}>
            {session ? (
              <section className={s.hero} aria-labelledby="hero-title">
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
              <section className={s.hero} aria-labelledby="hero-title">
                <p className={s.heroKicker}>{progress.days.length === 0 ? 'はじめての1セット' : '今日の1セット'}</p>
                <h1 id="hero-title" className={s.heroTitle}>
                  すべての種類から <span className="num">{quick}</span> 問
                </h1>
                <p className={s.heroNote}><J text="1問ずつ答えて、すぐに正解と理由を確かめます。途中でやめても続きから再開できます。" /></p>
                <Button block variant="onHero" onClick={onQuickStart} disabled={total === 0}>はじめる</Button>
              </section>
            )}

            <ReviewAdvice advice={advice} source={historySource} onReviewField={onReviewField} />

            <section className={s.section} aria-labelledby="review-title">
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

          <section className={s.colSide} aria-labelledby="cat-title">
            <div className={s.catHead}>
              <h2 id="cat-title" className={s.h2}>種類から選ぶ</h2>
              <span className={s.legend}><Battery cells={2} size="sm" label="電池の例" /> 覚えた度</span>
            </div>
            <ul className={s.cats}>
              {data.categories.map((c) => {
                const qs = data.questions.filter((q) => q.category === c.id);
                const mastered = qs.filter((q) => isMastered(progress.records[q.id])).length;
                const cells = batteryCells(mastered, qs.length);
                return (
                  <li key={c.id}>
                    <button type="button" className={s.cat} onClick={() => onOpenCategory(c.id)} disabled={qs.length === 0}>
                      <span className={s.catText}>
                        <span className={s.catName}>{c.name}</span>
                        <span className={s.catSub}>{qs.length === 0 ? '問題はまだありません' : c.description}</span>
                      </span>
                      {qs.length > 0 && (
                        <span className={s.catMeta}>
                          <Battery cells={cells} label={`${c.name}の覚えた度 ${mastered} / ${qs.length} 問`} />
                          <span className={s.catCount + ' num'}>{qs.length}問</span>
                        </span>
                      )}
                      <ChevronRight className={s.chev} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className={s.hint}><J text="電池は、2回続けて正解した問題の割合で満ちます。" /></p>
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
