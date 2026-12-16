# ℂ Pay

[遊び方マニュアル](docs/how-to-play.md) ・ [仕様](docs/spec.md) ・ [追加ルール](docs/rounds.md) ・ [タスクと証跡](docs/tasks.md) ・ [テスト計画](docs/test-plan.md)

## カードの見た目と音を確認する

開発時は [デバッグ](http://127.0.0.1:3000/debug) の「ガチャ演出プレビュー」で試合を作らずに演出を確認できます。カードをタップすると開封が完了します。[カード一覧](docs/card-gallery.png) と [背景素材の制作メモ](docs/nanobanana.md) も参照してください。

## 発表で試す機能（v0.6）

新しい試合を作って開始します。過去の試合には作成時のルールが残ります。

ホームの「ガイド」から遊び方、カード図鑑、試算を開けます。初期残高で SWAP → VERTICAL を試すと、順序による違いを説明できます。ガチャは25種、ビットスロットは無料の後10回、掛け金を使う回の当選率は50％です。

初めての人には、待機中のスライドを見てから「ビットスロット」→「無料で回す」→「ホーム」の順に試してもらうと、虚数と市場の関係を説明できます。最初の1000円なら600i円・800i円のどちらを引いても第1市場の範囲に入り、受け取るとスコアが300増えます。市場ごとに1回限りなので、受取前に角度と受取後の残高を確認してください。

1. ホームの「コードバトル」から「無料で練習する」を選び、JavaScript の出力を3問予想します。結果の各問を開くと解説が読めます。
2. 「勝負に戻る」でCPUか登録した友達を選びます。初期残高1000円なら実部から最大200円。500円を賭けるには、選んだ成分が2500円以上必要です。友達戦は双方が条件を満たすと成立します。すべて換金できないゲーム内通貨です。
3. 「カード」で並べ替えやNカード2枚の合成を試せます。ホームの「ガチャ」は1試合10回までです。
4. 右上の音ボタンで効果音を切り替えます。ONに戻すと決済音が試聴できます。端末の動きを減らす設定を有効にすると開封演出や紙吹雪を省略します。

## Windows で試合を開く

Node.js 24、Windows PowerShell、curl.exe、tar.exe、初回のネット接続が必要です。Cpay フォルダで次を実行します。

```powershell
.\local.cmd
```

起動時にこのセッション用の管理者パスワードを決めて入力してください。文字は表示されません。ローカルのFirestore EmulatorとNext.jsが起動します。PCにグローバルインストールはしません。

1. [管理画面](http://127.0.0.1:3000/admin) で同じパスワードを入力し、制限時間を決めて試合を作ります。標準は600秒です。
2. 参加リンクを別々のブラウザプロファイルで開き、名前を登録します。通常タブ間では参加者が同一になります。PCと同じ端末で試してください。ローカルのQRは別のスマホから開けません。
3. 「投影画面を開く」で匿名の全体表示を別タブに出し、管理画面で開始します。待機画面は自動で切り替わります。進行中も管理画面の参加QRまたはリンクから途中参加できます。
4. カードを売る人は「受け取る」からカードと価格を確認してQRを作成します。買う人は「支払う」から読み取るか12桁のコードを入力し、確認後に支払います。友達登録にも専用のコードが使えます。
5. 終了後は管理者が試合と集計開始・終了秒を指定し、プレビューを確認して公開します。途中から集計してもスコアは終了直前の残高の絶対値です。取引件数と交流王は指定区間で計算します。
6. やり直す場合は「新しい試合でやり直す」を選択します。参加者は名前を引き継ぎ新しい待機室へ移ります。カード、友達、回数、残高は初期状態です。以前の試合は別に残ります。
7. 終了は Ctrl+C。Emulatorのデータは停止時に消えます。再起動後は新しい試合を作ってください。

## 分離と検証

- cpay.cmd は子プロセス内だけでPATH・環境変数を設定します。npm 11.6.2、キャッシュ、一時ファイル、Temurin JRE 21、Firestore Emulator 1.22.0 は .local、依存は node_modules、ビルドは .next に置きます。配布物のハッシュを検証します。ローカル接続は demo-cpay、127.0.0.1:8185 に固定します。
- [デバッグ画面](http://127.0.0.1:3000/debug) は実部のみ、5人、カード売買1種の模擬環境です。開発時だけ利用でき、再読込でリセットします。実際の決済競合・通信断は以下の自動試験で検証します。
- 個別起動は別ターミナルで powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\emulator.ps1 と .\cpay.cmd run dev を実行します。この場合は .env.example を参考に .env.local へ管理者パスワードを設定します。
- 全プロセスを止めてから下の順で実行します。結合試験は一時的に8196、ブラウザ試験は8197と3192を使用します。Chromeが必要です。資格情報は要りません。

```powershell
.\cpay.cmd ci --no-audit --no-fund
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\emulator.ps1 setup
.\cpay.cmd run check
.\cpay.cmd run integration
.\cpay.cmd run e2e
.\cpay.cmd run e2e -- --natural
```

結合試験で意図的に競合させると、Emulatorがロックタイムアウトを出力する場合があります。再試行後の検証結果と終了コードを確認してください。初期化する場合は .local、node_modules、.next、tsconfig.tsbuildinfo、next-env.d.ts の生成物だけを取り除きます。package-lock.json は残します。

## Cloud Run 配備準備（未実施）

本番には専用プロジェクト、Firestore Native モードの既定DB、Secret Manager の cpay-admin-password、実行用サービスアカウントが必要です。Firestoreのルールとインデックスは firebase.json を参照してください。既存DBへ一括適用すると他アプリにも影響するので専用環境で差分を確認します。

- 実行アカウントには対象DBの roles/datastore.user と対象シークレットだけの roles/secretmanager.secretAccessor を設定します。サービスアカウント鍵は作成不要です。
- 配備担当には Cloud Run へのソース配備と実行アカウントの利用権限、ビルド用アカウントには Cloud Run ビルド権限が必要です。公開設定を変更する権限は管理者が扱います。Cloud Run、Cloud Build、Artifact Registry、Firestore、Secret Manager のAPIを準備します。
- 本番は CPAY_ADMIN_PASSWORD を Secret Manager から注入し、必要に応じて CPAY_ORIGIN に末尾スラッシュのない公開URLを設定します。PORT はCloud Runが指定します。FIRESTORE_EMULATOR_HOST、ローカル用のプロジェクトID、鍵ファイルは渡しません。Dockerfile は単一ホストの npm start 相当で起動します。cpay.cmd はローカル専用です。

以下は配備許可を得た後の例です。今回はクラウドへの操作を行っていません。

```powershell
docker build -t cpay:local .
docker run --rm -p 127.0.0.1:8080:8080 cpay:local
# 別ターミナルでトップページと /debug がそれぞれ200・404か確認
gcloud run deploy cpay --source . --project PROJECT_ID --region asia-northeast1 --service-account cpay-runtime@PROJECT_ID.iam.gserviceaccount.com --set-secrets CPAY_ADMIN_PASSWORD=cpay-admin-password:1 --no-allow-unauthenticated
```

上記は非公開の検証配備です。一般参加用の公開には別途承認後にCloud Runの呼出設定を変更します。管理者ログイン、2台でのHTTPSカメラ、40人試験、リビジョン変更時の復帰を確認してから本番利用します。障害時はCloud Runのトラフィックを直前の正常リビジョンへ戻し、DBの互換性を確認します。進行中の試合を削除しないでください。#   C P a y  
 