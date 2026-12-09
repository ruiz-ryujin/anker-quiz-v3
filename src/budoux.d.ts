// vite.config.ts の別名（BudouX の本体と日本語モデルだけを読む）の型
declare module 'budoux-parser' {
  export class Parser {
    constructor(model: Record<string, Record<string, number>>);
    parse(sentence: string): string[];
  }
}
declare module 'budoux-ja-model' {
  export const model: Record<string, Record<string, number>>;
}
