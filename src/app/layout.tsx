import "./globals.css";
import "./experience.css";
import "./prism.css";
export const metadata = {
  title: "ℂ Pay | Complex Pay",
  description: "複素数で遊ぶ決済ゲーム",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
