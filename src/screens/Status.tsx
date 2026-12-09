import { useEffect, useState } from 'react';
import { RefreshCw, TriangleAlert, WifiOff } from 'lucide-react';
import type { Issue } from '../lib/validate.ts';
import { Button } from '../components/Button.tsx';
import { Wordmark } from '../components/Wordmark.tsx';
import { APP_DISCLAIMER, APP_NAME } from '../lib/config.ts';
import { AppIcon } from '../components/AppIcon.tsx';
import s from './Status.module.css';

/**
 * 読込中＝起動画面の続き。index.html の起動表示・iOS 起動画像と同じ位置に、同じアイコンと名前を置く（つなぎ目で跳ばない）。
 * 1.2 秒を超えた時だけ「読み込んでいます」を足す（一瞬で終わる時にちらつかせない）。シマー・スピナーは出さない。
 * 起動直後はこの上に index.html の #boot（充電メーター付き）が重なっていて、退場は lib/boot.ts が受け持つ。
 * この画面が素で見えるのは「もう一度読み込む」の時だけ。
 */
export function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 1200); return () => clearTimeout(t); }, []);
  return (
    <div className={s.splash} aria-busy="true">
      <div className={s.splashC}>
        <AppIcon size={101} />
        <p className={s.splashName}>{APP_NAME}</p>
        <p className={s.splashNote} role="status">{slow ? '問題を読み込んでいます' : <span className="visually-hidden">問題を読み込んでいます</span>}</p>
      </div>
      <p className={s.splashFoot}>非公式・学習用</p>
    </div>
  );
}

/** 通信の失敗：何が起きたか＋直し方。謝罪文にしない（PLAYBOOK） */
export function NetworkError({ detail, onRetry }: { detail: string; onRetry: () => void }) {
  return (
    <div className={s.page}>
      <header className={s.header}><Wordmark /></header>
      <main className={s.main}>
        <div className={s.center}>
          <span className={s.icon} aria-hidden="true"><WifiOff /></span>
          <h1 className={s.title}>問題データを読み込めませんでした</h1>
          <p className={s.body}>電波の弱い場所か、通信が切れている可能性があります。電波のある場所で「もう一度読み込む」を押してください。</p>
          <p className={s.detail}>詳細：{detail}</p>
          <Button onClick={onRetry} icon={<RefreshCw />}>もう一度読み込む</Button>
        </div>
      </main>
      <footer className={s.footer}>{APP_DISCLAIMER}</footer>
    </div>
  );
}

/** データの書き方の誤り：どの問題の・どの項目が・何が違うか（店長がデータを直す時の画面） */
export function InvalidData({ issues, onRetry }: { issues: Issue[]; onRetry: () => void }) {
  return (
    <div className={s.page}>
      <header className={s.header}><Wordmark /></header>
      <main className={s.main}>
        <div className={s.block}>
          <span className={s.icon} data-tone="stop" aria-hidden="true"><TriangleAlert /></span>
          <h1 className={s.title}>問題データに直すところがあります（<span className="num">{issues.length}</span>件）</h1>
          <p className={s.body}>questions.json の下の場所を直してから、もう一度読み込んでください。パソコンでは <code>npm run check-data</code> でも同じ確認ができます。</p>
          <ol className={s.issues}>
            {issues.slice(0, 50).map((i, k) => (
              <li key={k} className={s.issue}>
                <span className={s.where}>{i.where}</span>
                <span>{i.message}</span>
              </li>
            ))}
          </ol>
          {issues.length > 50 && <p className={s.detail}>ほか {issues.length - 50} 件</p>}
          <Button onClick={onRetry} icon={<RefreshCw />}>もう一度読み込む</Button>
        </div>
      </main>
    </div>
  );
}
