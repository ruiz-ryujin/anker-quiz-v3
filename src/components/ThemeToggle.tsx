import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { THEME_KEY } from '../lib/config.ts';
import s from './IconButton.module.css';

type Theme = 'system' | 'light' | 'dark';
const order: Theme[] = ['system', 'light', 'dark'];
const label: Record<Theme, string> = { system: '表示：端末に合わせる', light: '表示：ライト', dark: '表示：ダーク' };

/** テーマ切替（端末に合わせる → ライト → ダーク）。既定は端末に合わせる（design-plan 論点1） */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => {
    const t = document.documentElement.dataset.theme;
    return t === 'light' || t === 'dark' ? t : 'system';
  });
  useEffect(() => {
    const el = document.documentElement;
    if (theme === 'system') { delete el.dataset.theme; try { localStorage.removeItem(THEME_KEY); } catch { /* 保存できない環境 */ } }
    else { el.dataset.theme = theme; try { localStorage.setItem(THEME_KEY, theme); } catch { /* 同上 */ } }
  }, [theme]);
  const Icon = theme === 'light' ? Sun : theme === 'dark' ? Moon : Monitor;
  return (
    <button type="button" className={s.btn} onClick={() => setTheme(order[(order.indexOf(theme) + 1) % 3])} aria-label={`${label[theme]}（押すと切り替え）`} title={label[theme]}>
      <Icon aria-hidden="true" />
    </button>
  );
}
