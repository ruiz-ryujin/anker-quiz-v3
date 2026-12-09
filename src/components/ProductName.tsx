import { Fragment } from 'react';
import { Parser } from 'budoux-parser';
import { model as jaModel } from 'budoux-ja-model';
import s from './ProductName.module.css';

/**
 * 和文を文節で折る（4周目 P1：「出／力が」「最初／に」のような語の途中の折れをなくす）。
 * BudouX（Google、Apache-2.0）で文節の境目を出し、そこに <wbr> を置いて、塊の中は keep-all で折らない。
 * Safari は CSS の word-break: auto-phrase に未対応なので、この方式にした（Chrome は CSS でも効くが、同じ見た目に揃える）。
 */
const parser = new Parser(jaModel);
const cache = new Map<string, string[]>();
const phrasesOf = (t: string) => {
  let v = cache.get(t);
  if (!v) { v = parser.parse(t); if (cache.size > 2000) cache.clear(); cache.set(t, v); }
  return v;
};
const hasJa = /[\u3040-\u30ff\u3400-\u9fff]/;

function Phrases({ text }: { text: string }) {
  if (!hasJa.test(text)) return <>{text}</>;
  const ph = phrasesOf(text);
  return <>{ph.map((p, i) => <Fragment key={i}>{i > 0 && <wbr />}{p}</Fragment>)}</>;
}

/**
 * 商品名を「シリーズ名（大）＋要スペックのチップ」に分解して出す（r2-02 §1-2、r2-03 §2-3）。
 * 「Anker 511 Charger (Nano 3, 30W)」→ 名前「Anker 511 Charger」＋チップ「Nano 3」「30W」。
 * 括弧が無い名前はそのまま。途中で折れないよう、単語ごとに nowrap で包む。
 */
export function splitProductName(name: string): { main: string; tags: string[] } {
  const m = name.match(/^(.*?)\s*\(([^)]*)\)\s*(.*)$/);
  if (!m) return { main: name, tags: [] };
  const tags = m[2].split(/\s*,\s*/).filter(Boolean);
  const main = (m[1] + (m[3] ? ' ' + m[3] : '')).trim();
  return { main, tags };
}

/** 欧文の単語・英数字の塊を折らない span に包み、和文は文節で折る（.phr = keep-all） */
export function NoBreakWords({ text }: { text: string }) {
  const parts = text.split(/([A-Za-z0-9][A-Za-z0-9.\-+/&]*(?:\s[0-9][A-Za-z0-9.\-+/]*)?)/g);
  return (
    <span className="phr">
      {parts.map((p, i) => (i % 2 === 1 ? <span key={i} className="nb">{p}</span> : <Phrases key={i} text={p} />))}
    </span>
  );
}

export function ProductName({ name, variant = 'block' }: { name: string; variant?: 'block' | 'compact' }) {
  const { main, tags } = splitProductName(name);
  return (
    <span className={[s.wrap, s[variant]].join(' ')}>
      <span className={s.main}>
        <NoBreakWords text={main} />
      </span>
      {tags.length > 0 && (
        <span className={s.tags}>
          {tags.map((t) => (
            <span key={t} className={s.tag}>{t}</span>
          ))}
        </span>
      )}
    </span>
  );
}
