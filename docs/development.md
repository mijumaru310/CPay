# ℂ Pay の開発とテスト

[Windows での起動手順](../README.md) · [テスト計画](test-plan.md)

## カードの見た目と音を確認する

開発時は [デバッグ](http://127.0.0.1:3000/debug) の「ガチャ演出プレビュー」で試合を作らずに演出を確認できます。カードをタップすると開封が完了します。[カード一覧](card-gallery.png) と [背景素材の制作メモ](nanobanana.md) も参照してください。

## 分離と検証

- cpay.cmd は子プロセス内だけでPATH・環境変数を設定します。npm 11.6.2、キャッシュ、一時ファイル、Temurin JRE 21、Firestore Emulator 1.22.0 は .local、依存は node_modules、ビルドは .next に置きます。配布物のハッシュを検証します。ローカル接続は demo-cpay、127.0.0.1:8185 に固定します。
- [デバッグ画面](http://127.0.0.1:3000/debug) は実部のみ、5人、カード売買1種の模擬環境です。開発時だけ利用でき、再読込でリセットします。実際の決済競合・通信断は以下の自動試験で検証します。
- 個別に起動するときは先に `.env.example` を参考に `.env.local` へ管理者パスワードを設定します。別々のターミナルで `powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\emulator.ps1` と `.\cpay.cmd run dev` を実行します。
- ローカルのアプリと Emulator を止めてから下の順で実行します。結合試験は一時的に8196、ブラウザ試験は8197と3192を使用します。Chromeが必要です。資格情報は要りません。

```powershell
.\cpay.cmd ci --no-audit --no-fund
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\emulator.ps1 setup
.\cpay.cmd run check
.\cpay.cmd run integration
.\cpay.cmd run e2e
.\cpay.cmd run e2e -- --natural
```

結合試験で意図的に競合させると、Emulatorがロックタイムアウトを出力する場合があります。再試行後の検証結果と終了コードを確認してください。初期化する場合は .local、node_modules、.next、tsconfig.tsbuildinfo、next-env.d.ts の生成物だけを取り除きます。package-lock.json は残します。

## Cloud Run 配備前の確認

[配備手順と公開の判断基準](deploy.md) を参照してください。検証環境と本番環境を分け、まず非公開で検証します。Google Cloud CLI がある Windows 環境で、上記の依存関係と Emulator を準備し、ローカルサーバーを止めて実行します。

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\preflight.ps1
```

送信候補の照合、lint・型・単体試験、本番ビルド、Emulator 結合試験、Chrome での強制終了と自然終了、本番モードのアクセス制御確認を順に行います。ポート3186も使用します。ファイル一覧の照合だけなら末尾に `-FilesOnly` を追加します。どちらもデプロイやクラウドへのファイル送信は行いません。
