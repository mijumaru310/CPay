# ℂ Pay 開発ルール

- [要求原文](REQUIREMENTS.md)は初期資料として保持する。後から確定した事項は[仕様](docs/spec.md)を優先する。実装前に[設計](docs/design.md)、[調整表](docs/game-balance.md)、[タスク](docs/tasks.md)、[試験](docs/test-plan.md)の関連箇所を読む。
- 依存先が完了した必須タスクを1件ずつ進める。着手時・検証時・完了時に状態を更新し、同じIDの試験と関連回帰試験の実測を記録する。実行できない試験は未確認と明記する。任意の演出で必須機能を遅らせない。
- ルール変更は先に仕様、理由、影響、試験を記録する。重大な矛盾はユーザーに確認する。価格・倍率・確率・上限を個別画面に直書きしない。進行中の設定は固定。
- 複素数の演算は共通化し、保存は100倍した安全整数。順位は整数二乗和。時計・抽選・権限・資産はサーバーで判定する。Firestoreで操作IDと変更・履歴を原子的に保存し、終了後の更新を拒否する。
- 対面QR売買を維持する。公開販売一覧や直接送金を加えない。結果公開前は本人にも順位を返さない。復帰は同一ブラウザの有効なCookieに限る。
- 日本語・スマホ優先。成功・失敗・確認中を区別し、未実装機能やダミーの結果を本番に表示しない。
- npmのロックファイルを管理する。開発試験はEmulatorを使い、本番の秘密情報・Cookie・鍵をコード、ログ、証跡に残さない。配備手順変更時はREADMEも更新する。

- [追加仕様](docs/rounds.md)を優先。Windowsでは cpay.ps1 経由でnpmを実行し、グローバル設定を変えない。開発用データを公開結果に流用しない。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
