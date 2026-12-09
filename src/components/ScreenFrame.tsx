import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import s from './ScreenFrame.module.css';

/** 戻る＋題名の上端、本文、下端の固定ボタン領域。設定・結果・復習で共通 */
export function ScreenFrame({ title, onBack, backLabel = '戻る', children, footer, wide }: { title: string; onBack?: () => void; backLabel?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  return (
    <div className={s.page} data-wide={wide || undefined}>
      <header className={s.top}>
        <div className={s.topInner}>
          {onBack ? (
            <button type="button" className={s.back} onClick={onBack} aria-label={backLabel}>
              <ChevronLeft aria-hidden="true" />
            </button>
          ) : <span className={s.spacer} />}
          <h1 className={s.title}>{title}</h1>
          <span className={s.spacer} />
        </div>
      </header>
      <main className={s.main} data-has-footer={footer ? true : undefined}>{children}</main>
      {footer && (
        <div className={s.foot}>
          <div className={s.footInner}>{footer}</div>
        </div>
      )}
    </div>
  );
}
