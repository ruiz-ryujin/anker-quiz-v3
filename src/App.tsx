import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import type { Dataset, Grade, Response } from './lib/types.ts';
import { indexDataset, loadDataset, type DataIndex, type LoadState } from './lib/data.ts';
import { applyResult, batteryCells, isMastered, loadProgress, localDate, saveProgress, type Progress, type SavedSession } from './lib/progress.ts';
import { makePermutation, shuffle } from './lib/quiz.ts';
import { historyModeFromUrl, loadSampleHistory, MAX_LOCAL_ANSWERS, pickHistory } from './lib/history.ts';
import { adviseReview, ADVICE, fieldReviewQueue, fieldStats } from './lib/weakness.ts';
import type { StudyHistory } from './lib/types.ts';
import { navigate, type NavDir } from './lib/nav.ts';
import { finishBoot } from './lib/boot.ts';
import { GlossaryProvider } from './components/Glossary.tsx';
import { Toast, type ToastMsg } from './components/Toast.tsx';
import { Home } from './screens/Home.tsx';
import { Setup } from './screens/Setup.tsx';
import { Result } from './screens/Result.tsx';
import { Review } from './screens/Review.tsx';
import { InvalidData, Loading, NetworkError } from './screens/Status.tsx';
import { QuizScreen } from './quiz/QuizScreen.tsx';

type Screen = { name: 'home' } | { name: 'setup'; category: string } | { name: 'quiz' } | { name: 'result' } | { name: 'review' };
const depth: Record<Screen['name'], number> = { home: 0, setup: 1, review: 1, quiz: 2, result: 3 };

export function App() {
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const reload = useCallback(() => {
    setLoad({ status: 'loading' });
    loadDataset().then(setLoad);
  }, []);
  useEffect(reload, [reload]);
  // 起動表示（index.html の #boot）は、読み込みが終わってから「4つ目のセルを充電→退場」させる（lib/boot.ts）
  useEffect(() => { if (load.status !== 'loading') finishBoot(); }, [load.status]);

  if (load.status === 'loading') return <Loading />;
  if (load.status === 'network-error') return <NetworkError detail={load.detail} onRetry={reload} />;
  if (load.status === 'invalid') return <InvalidData issues={load.issues} onRetry={reload} />;
  return <Ready data={load.data} />;
}

function Ready({ data }: { data: Dataset }) {
  const idx = useMemo(() => indexDataset(data), [data]);
  const [{ progress: initial, recovered }] = useState(() => loadProgress());
  const [progress, setProgress] = useState<Progress>(initial);
  const [screen, setScreen] = useState<Screen>({ name: 'home' });
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const say = useCallback((text: string, extra?: Partial<ToastMsg>) => setToast({ id: Date.now(), text, ...extra }), []);
  const now = Date.now();

  // 学習履歴の出どころ（端末の記録／サンプルのダミー）。lib/history.ts の説明を参照
  const historyMode = useMemo(() => historyModeFromUrl(location.search), []);
  const [sampleHistory, setSampleHistory] = useState<StudyHistory | null>(null);
  useEffect(() => {
    if (!data.meta.sample || historyMode === 'local') return;
    let alive = true;
    loadSampleHistory().then((h) => { if (alive) setSampleHistory(h); });
    return () => { alive = false; };
  }, [data.meta.sample, historyMode]);
  const history = useMemo(() => pickHistory(progress.answers, sampleHistory, historyMode), [progress.answers, sampleHistory, historyMode]);
  const advice = useMemo(() => adviseReview(fieldStats(history.events, data)), [history.events, data]);

  useEffect(() => {
    if (recovered) say('保存されていた記録が読めなかったため、記録を初期化しました');
  }, [recovered, say]);
  useEffect(() => {
    if (!saveProgress(progress)) say('この端末に記録を保存できません（プライベートブラウズ等）。閉じると記録が消えます');
  }, [progress, say]);

  // PWA：新しい版がある時は知らせて、押した時だけ更新（解答の途中を壊さない、r2-05 §8）
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  useEffect(() => {
    if (needRefresh) say('新しい版があります', { sticky: true, action: { label: '更新する', run: () => updateServiceWorker(true) } });
  }, [needRefresh, updateServiceWorker, say]);
  useEffect(() => {
    const off = () => say('オフラインです。読み込み済みの問題で続けられます', { sticky: true });
    const on = () => setToast(null);
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => { window.removeEventListener('offline', off); window.removeEventListener('online', on); };
  }, [say]);

  const screenRef = useRef(screen);
  const go = useCallback((next: Screen, dir?: NavDir) => {
    const cur = screenRef.current;
    const d: NavDir = dir ?? (depth[next.name] > depth[cur.name] ? 'forward' : depth[next.name] < depth[cur.name] ? 'back' : 'none');
    screenRef.current = next;
    navigate(() => setScreen(next), d);
  }, []);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  const cellsByField = useCallback(
    (p: Progress) => {
      const out: Record<string, number> = {};
      for (const f of data.fields) {
        const qs = data.questions.filter((q) => q.field === f.id);
        out[f.id] = batteryCells(qs.filter((q) => isMastered(p.records[q.id])).length, qs.length);
      }
      return out;
    },
    [data],
  );

  const start = useCallback(
    (qids: string[], title: string, origin: SavedSession['origin']) => {
      const session: SavedSession = {
        id: String(Date.now()),
        title,
        origin,
        qids,
        perms: Object.fromEntries(qids.map((id) => [id, makePermutation(idx.questions.get(id)!)])),
        index: 0,
        results: {},
        startedAt: Date.now(),
        startCells: cellsByField(progress),
      };
      setProgress((p) => ({ ...p, session }));
      go({ name: 'quiz' });
    },
    [idx, go, cellsByField, progress],
  );

  const startSet = useCallback(
    (o: { category?: string; field?: string; count: number }) => {
      const pool = data.questions.filter((q) => (!o.category || q.category === o.category) && (!o.field || q.field === o.field));
      const qids = shuffle(pool.map((q) => q.id)).slice(0, o.count);
      const title = o.category
        ? `${idx.categories.get(o.category)?.name}／${o.field ? idx.fields.get(o.field)?.name : 'すべての分野'}`
        : 'すべての種類から';
      start(qids, title, { kind: 'set', ...o });
    },
    [data, idx, start],
  );

  const onAnswer = useCallback((qid: string, response: Response, grade: Grade) => {
    const t = Date.now();
    setProgress((p) => {
      if (!p.session) return p;
      const session = { ...p.session, results: { ...p.session.results, [qid]: { verdict: grade.verdict, response, hits: grade.hits, total: grade.total } } };
      const today = localDate(t);
      return {
        ...p,
        session,
        records: { ...p.records, [qid]: applyResult(p.records[qid], grade.verdict, t) },
        answers: [...p.answers, { qid, field: idx.questions.get(qid)?.field ?? '', verdict: grade.verdict, at: new Date(t).toISOString() }].slice(-MAX_LOCAL_ANSWERS),
        days: p.days.includes(today) ? p.days : [...p.days, today].slice(-120),
      };
    });
  }, [idx]);

  const startFieldReview = useCallback(
    (field: string) => {
      const qids = fieldReviewQueue(field, data, progress.records, Date.now(), ADVICE.setSize);
      if (qids.length === 0) return;
      start(shuffle(qids), `${idx.fields.get(field)?.name ?? '分野'}の復習`, { kind: 'set', field, count: qids.length });
    },
    [data, idx, progress.records, start],
  );

  const onAdvance = useCallback(() => {
    const s = progress.session;
    if (!s) return;
    if (s.index >= s.qids.length - 1) {
      const finished = { ...s, finishedAt: Date.now() };
      setProgress((p) => ({ ...p, session: null, lastFinished: finished }));
      go({ name: 'result' });
    } else {
      setProgress((p) => (p.session ? { ...p, session: { ...p.session, index: p.session.index + 1 } } : p));
    }
  }, [progress.session, go]);

  const toggleBookmark = useCallback(
    (qid: string) => {
      const has = progressRef.current.bookmarks.includes(qid);
      say(has ? 'チェックを外しました' : 'チェックしました。復習に入ります');
      setProgress((p) => ({ ...p, bookmarks: has ? p.bookmarks.filter((x) => x !== qid) : [...new Set([...p.bookmarks, qid])] }));
    },
    [say],
  );

  // 問題の確認用リンク：?check=id1,id2 で指定の問題だけを出す（店長が1問ずつ見た目を確かめる用）
  const checked = useRef(false);
  useEffect(() => {
    if (checked.current) return;
    checked.current = true;
    const ids = (new URLSearchParams(location.search).get('check') ?? '').split(',').filter((id) => idx.ids.has(id));
    if (ids.length) start(ids, '問題の確認', { kind: 'retry' });
  }, [idx, start]);

  const bookmarks = useMemo(() => new Set(progress.bookmarks), [progress.bookmarks]);

  let view: React.ReactNode = null;
  switch (screen.name) {
    case 'home':
      view = (
        <Home
          data={data}
          idx={idx}
          progress={progress}
          now={now}
          onContinue={() => go({ name: 'quiz' })}
          onQuickStart={() => startSet({ count: 10 })}
          onOpenCategory={(category) => go({ name: 'setup', category })}
          onOpenReview={() => go({ name: 'review' })}
          advice={advice}
          historySource={history.source}
          onReviewField={startFieldReview}
        />
      );
      break;
    case 'setup':
      view = <Setup data={data} progress={progress} categoryId={screen.category} onBack={() => go({ name: 'home' })} onStart={startSet} />;
      break;
    case 'review':
      view = (
        <Review
          idx={idx}
          progress={progress}
          now={now}
          onBack={() => go({ name: 'home' })}
          onStart={(qids, kind) => start(shuffle(qids), kind === 'bookmarks' ? 'チェックした問題' : '復習', { kind })}
          onToggleBookmark={toggleBookmark}
        />
      );
      break;
    case 'quiz':
      view = progress.session ? (
        <QuizScreen
          idx={idx}
          sample={!!data.meta.sample}
          session={progress.session}
          bookmarks={bookmarks}
          onAnswer={onAnswer}
          onAdvance={onAdvance}
          onQuit={() => { go({ name: 'home' }, 'back'); say('途中から再開できます'); }}
          onToggleBookmark={toggleBookmark}
        />
      ) : null;
      break;
    case 'result':
      view = progress.lastFinished ? (
        <Result
          idx={idx}
          session={progress.lastFinished}
          progress={progress}
          onRetry={(qids) => start(shuffle(qids), `もう一度（${qids.length}問）`, { kind: 'retry' })}
          onAgain={() => {
            const o = progress.lastFinished!.origin;
            if (o.kind === 'set') startSet(o);
            else go({ name: 'home' }, 'finish');
          }}
          onHome={() => go({ name: 'home' }, 'finish')}
        />
      ) : null;
      break;
  }
  if (!view) view = <Home data={data} idx={idx} progress={progress} now={now} onContinue={() => go({ name: 'quiz' })} onQuickStart={() => startSet({ count: 10 })} onOpenCategory={(category) => go({ name: 'setup', category })} onOpenReview={() => go({ name: 'review' })} advice={advice} historySource={history.source} onReviewField={startFieldReview} />;

  return (
    <GlossaryProvider terms={data.glossary}>
      {view}
      <Toast msg={toast} onDone={() => setToast(null)} />
    </GlossaryProvider>
  );
}

export type { DataIndex };
