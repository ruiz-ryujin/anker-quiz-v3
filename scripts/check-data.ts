// 問題データの検証（アプリのデータエラー画面と同じ検証）。
// 使い方: npm run check-data            … public/data/questions.json を調べる
//         npm run check-data -- 別の.json … 指定のファイルを調べる
// Node 22.6 以降の型ストリップでそのまま動く（validate.ts は実行時の import を持たない）。
import { readFileSync } from 'node:fs';
import { validateDataset } from '../src/lib/validate.ts';

const file = process.argv[2] ?? new URL('../public/data/questions.json', import.meta.url).pathname;
let json: unknown;
try {
  json = JSON.parse(readFileSync(file, 'utf8'));
} catch (e) {
  console.error(`読めません: ${file}\n${(e as Error).message}\n（カンマの付け忘れ・付けすぎ、" の閉じ忘れがよくある原因です）`);
  process.exit(1);
}
const r = validateDataset(json);
if (r.ok) {
  const d = r.data;
  console.log(`OK: ${file}\n  問題 ${d.questions.length} 問／種類 ${d.categories.length}／分野 ${d.fields.length}／商品 ${d.products.length}／用語 ${d.glossary.length}`);
} else {
  console.error(`直すところが ${r.issues.length} 件あります: ${file}`);
  for (const i of r.issues) console.error(`- ${i.where}\n    ${i.message}`);
  process.exit(1);
}
