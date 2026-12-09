import { APP_NAME } from '../lib/config.ts';
import s from './Wordmark.module.css';

/**
 * 独自ワードマーク（W8）：電池のマーク（中にチェック＝アイコンと同じ形、3周目 N7）＋仮称。Anker のロゴ形・シアンを使わない。
 * 電池は「知識を充電する」の比喩で、分野ごとの覚えた度と同じ記号。
 */
export function Wordmark() {
  return (
    <span className={s.mark}>
      <svg viewBox="0 0 28 18" width="28" height="18" aria-hidden="true" className={s.icon}>
        <rect x="1" y="1" width="23" height="16" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="25" y="6" width="2.5" height="6" rx="1" fill="currentColor" />
        <path d="M7.5 9.2 L10.8 12.3 L17 6" fill="none" className={s.check} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span className={s.name}>{APP_NAME}</span>
    </span>
  );
}
