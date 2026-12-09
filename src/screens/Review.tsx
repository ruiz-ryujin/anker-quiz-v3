import { useState } from 'react';
import { Bookmark, BookmarkCheck, CircleCheck } from 'lucide-react';
import type { DataIndex } from '../lib/data.ts';
import { dueForReview, stillWrong, type Progress } from '../lib/progress.ts';
import { correctLabel } from '../lib/quiz.ts';
import { Button } from '../components/Button.tsx';
import { ScreenFrame } from '../components/ScreenFrame.tsx';
import { RichText } from '../components/Glossary.tsx';
import s from './Review.module.css';

type Tab = 'due' | 'wrong' | 'marks';

interface Props {
  idx: DataIndex;
  progress: Progress;
  now: number;
  onBack: () => void;
  onStart: (qids: string[], kind: 'review' | 'bookmarks') => void;
  onToggleBookmark: (qid: string) => void;
}

/** 復習リスト。今日の復習（期限が来た）／間違えたまま／チェック の3つ。各タブに空の状態を用意 */
export function Review({ idx, progress, now, onBack, onStart, onToggleBookmark }: Props) {
  const lists: Record<Tab, string[]> = {
    due: dueForReview(progress.records, idx.ids, now),
    wrong: stillWrong(progress.records, idx.ids),
    marks: progress.bookmarks.filter((id) => idx.ids.has(id)),
  };
  const [tab, setTab] = useState<Tab>(lists.due.length ? 'due' : lists.wrong.length ? 'wrong' : 'marks');
  const list = lists[tab];
  const labels: Record<Tab, string> = { due: '今日の復習', wrong: '間違えた', marks: 'チェック' };
  const empty: Record<Tab, { title: string; body: string }> = {
    due: { title: '今日の復習はありません', body: '間違えた問題は翌日、正解した問題は3日後・7日後にここへ戻ってきます。' },
    wrong: { title: '間違えたままの問題はありません', body: '間違えた問題は、次に正解するまでここに残ります。' },
    marks: { title: 'チェックした問題はありません', body: '判定のあとに「チェック」を押すと、ここに集まります。' },
  };
  const pname = (id: string) => idx.products.get(id)?.name ?? id;
  const marks = new Set(progress.bookmarks);

  return (
    <ScreenFrame
      title="復習"
      onBack={onBack}
      backLabel="ホームへ戻る"
      footer={<Button block disabled={list.length === 0} onClick={() => onStart(list, tab === 'marks' ? 'bookmarks' : 'review')}>{list.length ? <>この<span className="num">{list.length}</span>問をはじめる</> : 'はじめる'}</Button>}
    >
      <div className={s.tabs} role="tablist" aria-label="復習の種類">
        {(Object.keys(labels) as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" id={`tab-${t}`} aria-selected={tab === t} aria-controls="review-panel" className={s.tab} onClick={() => setTab(t)}>
            {labels[t]}
            <span className={s.tabCount + ' num'}>{lists[t].length}</span>
          </button>
        ))}
      </div>

      <div id="review-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={s.panel}>
        {list.length === 0 ? (
          <div className={s.empty}>
            <span className={s.emptyIcon} aria-hidden="true"><CircleCheck /></span>
            <p className={s.emptyTitle}>{empty[tab].title}</p>
            <p className={s.emptyBody}>{empty[tab].body}</p>
          </div>
        ) : (
          <ul className={s.list}>
            {list.map((id) => {
              const q = idx.questions.get(id)!;
              const r = progress.records[id];
              return (
                <li key={id} className={s.item}>
                  <div className={s.text}>
                    <p className={s.meta}>
                      <span>{idx.fields.get(q.field)?.name}</span>
                      {r && r.wrong > 0 && <span className="num">間違い {r.wrong} 回</span>}
                    </p>
                    <p className={s.ask}><RichText text={q.stem.ask} glossary={false} /></p>
                    <p className={s.answer}>
                      <span className={s.answerLabel}>{q.format === 'order' ? '正しい順' : '正解'}</span>
                      <RichText text={correctLabel(q, pname).join(q.format === 'order' ? ' → ' : '、')} glossary={false} />
                    </p>
                  </div>
                  <button type="button" className={s.mark} aria-pressed={marks.has(id)} aria-label={marks.has(id) ? 'チェックを外す' : 'チェックする'} onClick={() => onToggleBookmark(id)}>
                    {marks.has(id) ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ScreenFrame>
  );
}
