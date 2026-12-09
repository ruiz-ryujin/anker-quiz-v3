import type { CompareTable, Product } from '../lib/types.ts';
import { ProductPhoto } from '../components/ProductPhoto.tsx';
import { ProductName } from '../components/ProductName.tsx';
import s from './CompareCard.module.css';

/**
 * 比較カード（W9）。上に2商品（写真＋名前）、各行は「ラベルを上・値を2列」の積み型（S4：狭い幅でラベルが割れない）。
 * 違う行だけ強調（NN/g、r2-02 §3）。値は等幅数字＋単位。
 * CSS で表示を grid にしても表として読まれるよう、role を明示する（WebKit は display を変えると表の意味を落とすことがある）。
 */
export function CompareCard({ table, products }: { table: CompareTable; products: Map<string, Product> }) {
  const [a, b] = table.products.map((id) => products.get(id)!);
  return (
    <figure className={s.card}>
      <figcaption className={s.caption}>比べてみる</figcaption>
      <table className={s.table} role="table">
        <thead role="rowgroup">
          <tr role="row" className={s.headRow}>
            {[a, b].map((p) => (
              <th key={p.id} scope="col" role="columnheader" className={s.product}>
                <ProductPhoto src={p.image} alt="" size="sm" priority />
                <ProductName name={p.name} variant="compact" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {table.rows.map((r) => {
            const diff = r.values[0] !== r.values[1];
            return (
              <tr key={r.label} role="row" className={s.row} data-diff={diff || undefined}>
                <th scope="row" role="rowheader" className={s.label}>
                  {r.label}
                  {diff && <span className={s.diffTag}>違い</span>}
                </th>
                {r.values.map((v, i) => (
                  <td key={i} role="cell" className={s.cell}>
                    <span className={s.value + ' num'}>{v}</span>
                    {r.unit && <span className={s.unit}>{r.unit}</span>}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </figure>
  );
}
