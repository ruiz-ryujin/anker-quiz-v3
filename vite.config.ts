import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'node:url';

// BudouX は和文の分かち（文節）だけ使う。index から読むと中国語・タイ語のモデルと HTML 処理まで入る（+430KB）ので、
// 本体（parser）と日本語モデルだけを直接読む（package の exports が下の階層を公開していないため別名で指す）
const budoux = (f: string) => fileURLToPath(new URL(`./node_modules/budoux/module/${f}`, import.meta.url));

// 公開・push はしない（本人指示）。base は相対にして、どこに置いても開けるようにする。
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png', 'favicon-32.png'],
      manifest: {
        name: '店頭ドリル（非公式・学習用）',
        short_name: '店頭ドリル',
        description: '店頭スタッフ向けの非公式な商品知識ドリル。Anker Japan 公式のサービスではありません。',
        lang: 'ja',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#FFFFFF',
        start_url: './',
        scope: './',
        id: './',
        orientation: 'portrait',
        // 白×青（2026-12-09 本人の方向修正）。Android の起動画面は background_color＋アイコン＋name で自動生成される
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // 和文フォントの分割ファイル（約120）は先読みしない。使った分だけ実行時にキャッシュする
        globPatterns: ['**/*.{js,css,html,svg,json,png}', '**/figtree-latin-*.woff2'],
        globIgnores: ['**/noto-sans-jp-*', '**/splash/**'], // iOS 起動画像は追加時に iOS が取るだけなので先読みしない
        runtimeCaching: [
          {
            urlPattern: ({ url }) => /\.woff2$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'fonts', expiration: { maxEntries: 200 } },
          },
          {
            urlPattern: ({ url }) => /\.(webp|jpg|jpeg|png)$/.test(url.pathname),
            handler: 'CacheFirst',
            options: { cacheName: 'photos', expiration: { maxEntries: 400 } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      'budoux-parser': budoux('parser.js'),
      'budoux-ja-model': budoux('data/models/ja.js'),
    },
  },
  build: { target: 'es2022' },
});
