import s from './ProgressBar.module.css';

const MAX_CELLS = 15;

/**
 * 進捗。
 * - 既定：太い進捗バー（Duolingo の型、高さ 12px）。伸びはバネ 280ms。
 * - variant="battery"（出題の上端）：電池の形。問題数が 15 以下なら 1問＝1セルで、答えるごとに1セル「充電」される（N6）。
 *   16問以上はセルが細くなりすぎるので、電池の外形のまま連続の塗りにする。満充電で外枠も青になる。
 */
export function ProgressBar({ value, max, label, tone, variant = 'bar' }: { value: number; max: number; label: string; tone?: 'onHero'; variant?: 'bar' | 'battery' }) {
  const pct = max === 0 ? 0 : Math.min(1, value / max);
  if (variant === 'battery') {
    const cells = max <= MAX_CELLS;
    return (
      <div className={s.battery} data-full={pct === 1 || undefined} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
        <div className={s.bBody} data-cells={cells || undefined}>
          {cells
            ? Array.from({ length: max }, (_, i) => <span key={i} className={s.bCell} data-on={i < value || undefined} data-new={i === value - 1 || undefined} />)
            : pct > 0 && <span className={s.bFill} style={{ width: `${pct * 100}%` }} />}
        </div>
        <span className={s.bTip} />
      </div>
    );
  }
  return (
    <div className={s.track} data-tone={tone} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      {pct > 0 && <div className={s.fill} data-grow="" style={{ width: `${pct * 100}%` }} />}
    </div>
  );
}
