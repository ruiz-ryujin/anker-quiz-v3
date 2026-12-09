/**
 * アプリのアイコン（ホーム画面アイコン・起動画面と同じ絵）。public/icon.svg と同じ図形。
 * 生成元：design-study/round2-anker/tools/make-icons.cjs（形を変える時は両方を揃える）
 */
export function AppIcon({ size = 96 }: { size?: number }) {
  return (
    <svg viewBox="0 0 512 512" width={size} height={size} aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="112" fill="#1262E0"/><rect x="102" y="172" width="272" height="168" rx="38" fill="none" stroke="#fff" strokeWidth="28"/><rect x="398" y="214" width="26" height="84" rx="10" fill="#fff"/><path d="M 176 258 L 220 300 L 302 214" fill="none" stroke="#fff" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
