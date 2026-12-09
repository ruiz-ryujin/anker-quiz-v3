import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree/index.css';
import './styles/base.css';
import './styles/tokens.css';
import { App } from './App.tsx';

/**
 * 和文の Web フォント（Noto Sans JP、unicode-range 分割）は Hiragino が無い端末（Windows・Android）でだけ読む。
 * CSS 自体が大きい（約120の @font-face）ので描画を止めないよう後から読む（r2-03 §1-3）。
 */
function hasHiragino(): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return false;
  const t = '永あア漢字';
  const w = (f: string) => { ctx.font = `32px ${f}`; return ctx.measureText(t).width; };
  const h = w('"Hiragino Sans", "Hiragino Kaku Gothic ProN", monospace');
  return h !== w('monospace') && w('"Hiragino Sans", "Hiragino Kaku Gothic ProN", serif') !== w('serif');
}
if (!hasHiragino()) void import('@fontsource-variable/noto-sans-jp/index.css');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
