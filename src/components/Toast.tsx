import { useEffect } from 'react';
import s from './Toast.module.css';

export interface ToastMsg { id: number; text: string; action?: { label: string; run: () => void }; sticky?: boolean }

/** 下からせり上がる小さな知らせ（spring-fast）。2.4 秒で消える（sticky は消えない） */
export function Toast({ msg, onDone }: { msg: ToastMsg | null; onDone: () => void }) {
  useEffect(() => {
    if (!msg || msg.sticky) return;
    const t = setTimeout(onDone, 2400);
    return () => clearTimeout(t);
  }, [msg, onDone]);
  return (
    <div className={s.region} role="status" aria-live="polite">
      {msg && (
        <div key={msg.id} className={s.toast}>
          <span>{msg.text}</span>
          {msg.action && (
            <button type="button" className={s.action} onClick={() => { msg.action!.run(); onDone(); }}>
              {msg.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
