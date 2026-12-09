import s from './Battery.module.css';

/**
 * 電池（覚えた度）。4 セル。キャラの代わりに「命」を担う記号（design-plan §1-1）。
 * 色は青（主色）。空のセルは線の色。
 * chargeFrom を渡すと、そのセルから cells までが順に「充電」される（結果画面で増えた分を見せる。4周目 P3）。
 */
export function Battery({ cells, size = 'md', label, chargeFrom }: { cells: number; size?: 'sm' | 'md' | 'lg'; label?: string; chargeFrom?: number }) {
  return (
    <span className={[s.battery, s[size]].join(' ')} role="img" aria-label={label ?? `覚えた度 ${cells} / 4`}>
      <span className={s.body}>
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={s.cell}
            data-bcell=""
            data-on={i < cells || undefined}
            data-charge={(chargeFrom !== undefined && i >= chargeFrom && i < cells) || undefined}
            style={{ '--k': i, ...(chargeFrom !== undefined && i >= chargeFrom ? { animationDelay: `${360 + (i - chargeFrom) * 140}ms` } : null) } as React.CSSProperties}
          />
        ))}
      </span>
      <span className={s.tip} />
    </span>
  );
}
