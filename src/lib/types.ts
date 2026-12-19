/**
 * 問題データの型（店長の問題を流し込む時の正本）。
 * JSON は public/data/questions.json。検証は lib/validate.ts（`npm run check-data` でも同じ検証が走る）。
 *
 * 用語：
 *  - format（形式）  … single=1つ選ぶ／photo=写真つきの商品から1つ選ぶ／multi=複数選ぶ／order=並び替え
 *  - category（章）  … 第1章 基本・店舗運営／第2章 商品知識 など。並び順がそのまま「第N章」になる（2026-12-19〜）
 *  - field（分野）    … チャージャー・バッテリー など（データ側で定義）
 */

export type Format = 'single' | 'photo' | 'multi' | 'order';

export interface Dataset {
  /** データ形式の版。今は 1 */
  schema: 1;
  meta: DatasetMeta;
  categories: Category[];
  fields: Field[];
  /** 商品（写真・名前）。問題からは id で参照する */
  products: Product[];
  /** 用語。問題文・選択肢・解説の中に `match` の文字列があると自動で下線が付き、タップで説明が出る */
  glossary: GlossaryTerm[];
  questions: Question[];
}

export interface DatasetMeta {
  title: string;
  /** データの版（例 "2026-12-09"）。画面のフッターに出す */
  version: string;
  /** true のとき、画面に「サンプル」の表示を出す。店長の本番データでは false か省略 */
  sample?: boolean;
  /** 作成者・注記など（任意） */
  note?: string;
}

/** 章。categories の並び順で「第1章」「第2章」…と表示する。問題が0問の章はホームで「準備中」になる */
export interface Category {
  id: string;
  /** 例「基本・店舗運営」（「第1章」は付けない。画面が付ける） */
  name: string;
  /** ホームに出す短い説明（任意） */
  description?: string;
}

export interface Field {
  id: string;
  /** 例「接客英語」 */
  name: string;
  /** どの章の分野か（任意）。書くと、その章の設定画面だけに出る（「まだ問題がない分野」の注記も章ごとになる） */
  category?: string;
}

export interface Product {
  id: string;
  /** 正式名。例「Anker 511 Charger (Nano 3, 30W)」 */
  name: string;
  /** 接客で呼ぶ名前（任意）。例「Nano 3 の 30W」。無ければ name から自動で作る */
  shortName?: string;
  /** 写真のパス（public/ からの相対）。白背景の正方形を推奨 */
  image?: string;
  /** 要スペック（比較カードやチップに使う）。例 [{label:'出力', value:'30', unit:'W'}] */
  specs?: Spec[];
}

export interface Spec {
  label: string;
  value: string;
  unit?: string;
}

export interface GlossaryTerm {
  id: string;
  /** 見出し語。例「USB PD」 */
  term: string;
  /** 本文中で探す文字列（1つ以上）。例 ["USB PD", "PD"] */
  match: string[];
  /** 説明（2〜3文） */
  body: string;
}

/** 問題文。状況・セリフ（任意、細字）と問い（必須、太字）に分ける（r2-03 §2-2） */
export interface Stem {
  /** 状況・お客さまのセリフ。セリフは「」を付けずに書く（画面で引用として組む） */
  situation?: string;
  /** 誰の発言か（任意）。例「お客さま」。situation がセリフの時に付ける */
  speaker?: string;
  /** 問い。例「どれをすすめる？」 */
  ask: string;
  /** 問題に出す商品写真（問題文に商品名がある時だけ。答えがバレる写真は入れない） */
  productId?: string;
}

/** 解説。1行目の結論と理由に分ける（Shute 2008「扱いやすい単位で」） */
export interface Explanation {
  /** 結論（1行）。例「海外では行き先のコンセント形状を先に聞く」 */
  summary: string;
  /** 理由・補足（任意） */
  body?: string;
  /** 回答後に出す商品（答えの商品写真など、任意） */
  productId?: string;
}

export interface QuestionBase {
  /** 一意の id。サンプルは "sample-" で始める */
  id: string;
  format: Format;
  category: string;
  field: string;
  stem: Stem;
  explanation: Explanation;
  /** 比較カード（任意）。2商品の比較を解説の中に出す */
  compare?: CompareTable;
}

/** 1つ選ぶ（四択など）。choices の並びは画面で毎回シャッフルされる */
export interface SingleQuestion extends QuestionBase {
  format: 'single';
  choices: string[];
  /** 正解の choices の添字（0 始まり） */
  answer: number;
}

/** 写真つきの商品から1つ選ぶ。choices は products の id */
export interface PhotoQuestion extends QuestionBase {
  format: 'photo';
  choices: string[];
  answer: number;
}

/** 複数選ぶ。answers は正解の添字すべて */
export interface MultiQuestion extends QuestionBase {
  format: 'multi';
  choices: string[];
  answers: number[];
}

/** 並び替え。items は「正しい順」に書く（画面でシャッフルして出す） */
export interface OrderQuestion extends QuestionBase {
  format: 'order';
  items: string[];
}

export type Question = SingleQuestion | PhotoQuestion | MultiQuestion | OrderQuestion;

export interface CompareTable {
  /** 比べる2商品の id */
  products: [string, string];
  /** 行。値は products の順 */
  rows: { label: string; values: [string, string]; unit?: string }[];
}

/* ---------- 回答（画面の状態） ---------- */

/** single/photo/multi は選んだ「元の添字」、order は並べた「元の添字の順」 */
export type Response =
  | { format: 'single' | 'photo'; picked: number }
  | { format: 'multi'; picked: number[] }
  | { format: 'order'; sequence: number[] };

export type Verdict = 'correct' | 'partial' | 'wrong';

export interface Grade {
  verdict: Verdict;
  /** multi：正しく選べた数／正解の数。order：正しい位置の数／全体 */
  hits?: number;
  total?: number;
}

/* ---------- 学習履歴（分野別の正答率 → 「復習した方がいい分野」） ---------- */

/**
 * 1問に1回答えた記録。分野別の正答率の計算に使う。
 * 本番：アプリが答えるたびに端末へ追記する（progress.answers）。
 * サンプル：public/data/sample-history.json（ダミー）。同じ形なので、後でサーバー集計などに差し替える時もこの形で渡せばよい。
 */
export interface AnswerEvent {
  /** 問題の id */
  qid: string;
  /** 答えた時点の分野 id（問題データが後で変わっても集計がずれないよう、記録に写しておく） */
  field: string;
  /** correct のみを「正解」に数える（一部正解・わからないは不正解側） */
  verdict: Verdict;
  /** 答えた時刻（ISO 8601。例 "2026-12-08T18:20:00+09:00"） */
  at: string;
}

/** 学習履歴ファイル（サンプル用のダミー。public/data/sample-history.json） */
export interface StudyHistory {
  schema: 1;
  /** true のとき画面に「サンプルの履歴」と出す */
  sample?: boolean;
  note?: string;
  answers: AnswerEvent[];
}
