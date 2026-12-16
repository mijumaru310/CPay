# ℂ Pay の配備と当日の運用

## 1. 候補を固定する（D3a）

- 発表用の候補コミットを選び、Git の差分が空であることを確認する。ソース配備では作業ディレクトリの内容が送信される。候補のハッシュを控え、変更したら再試験する。
- [README](../README.md) の preflight.ps1 を実行する。Git 管理下の src・public とルートの必要ファイルだけが送信候補になる。ファイル名の検査には限界があるため、ソースと公開素材の内容も確認する。公開素材には誰でもアクセスできる。
- 検証と本番で Google Cloud プロジェクトを分ける。試合・セッション・パスワードをコピーしない。以下のクラウド作業には費用が発生し得る。対象プロジェクト、予算通知先、公開日時、終了後にデータを消す日を主催者と決める。

## 2. 非公開で起動する（D3・D4）

1. 検証プロジェクトで課金設定、予算通知、Cloud Run、Cloud Build、Artifact Registry、Firestore、Secret Manager の API を確認する。東京リージョンを候補とし、Firestore Native モードの既定 DB を用意する。専用 DB に限り [ルール](../firestore.rules) と [インデックス](../firestore.indexes.json) の差分を確認して適用する。アプリ配備だけでは反映されない。クライアントの直接アクセスは禁止する。
   請求先の紐付けで `Cloud billing quota exceeded` が出たら [Google の請求先上限引き上げフォーム](https://support.google.com/code/contact/billing_quota_increase) で追加枠を申請する。別アプリの請求を解除しない。承認後は作成済みの同じプロジェクトを使い、請求の有効化と予算通知を個別に確認する。

2. 実行用 cpay-runtime に対象 DB の roles/datastore.user、対象シークレットだけの roles/secretmanager.secretAccessor を付与する。Secret Manager で十分に長いランダムな管理パスワードを改行なしで登録する。鍵ファイルや .env をアップロードしない。配備者にはソース配備と実行アカウントの利用権限、ビルド用には Cloud Run のビルド権限を用意する。[ソース配備の権限](https://docs.cloud.google.com/run/docs/deploying-source-code) と [シークレット設定](https://docs.cloud.google.com/run/docs/configuring/services/secrets) を参照。
3. 以下は承認後に新規の検証サービスに使う例。PROJECT_ID とシークレットの版番号を確認する。グローバルの既定プロジェクトは変更しない。Cloud Build で Dockerfile をビルドする。最初は最小0、最大2インスタンスを目安とし、負荷試験で調整する。[予算通知](https://docs.cloud.google.com/billing/docs/how-to/budgets)や台数設定だけで費用の上限は保証されない。

```powershell
$project = 'PROJECT_ID'
$region = 'asia-northeast1'
gcloud.cmd run deploy cpay --source . --project $project --region $region --service-account "cpay-runtime@$project.iam.gserviceaccount.com" --set-secrets CPAY_ADMIN_PASSWORD=cpay-admin-password:1 --min=0 --max=2 --no-allow-unauthenticated
```

PORT は Cloud Run に任せる。FIRESTORE_EMULATOR_HOST、GCLOUD_PROJECT=demo-cpay、GOOGLE_APPLICATION_CREDENTIALS は設定しない。CPAY_ORIGIN は既定でリクエストのホストを使う。固定する場合は末尾スラッシュなしの HTTPS URL とし、別ホストからの操作が拒否されることに注意する。

4. ビルド結果、イメージのダイジェスト、リビジョン名を記録。未認証の外部アクセスが拒否されることを確認する。呼び出し権限を持つアカウントで [認証付きの接続](https://docs.cloud.google.com/run/docs/authenticating/developers) を使いトップと /debug を確認する。ローカルのプロキシは Secure Cookie や QR の実機試験には使わない。

## 3. 公開前リハーサル（D4・Q2・Q3・D5）

- 参加用 QR を通常のスマホブラウザから直接開く試験では、主催者の承認後に検証サービスを時間限定で一般アクセス可能にする。URL を知る第三者もアクセスできる。検証用の名前だけを使い、終了直後に非公開に戻して未認証での拒否を確認する。
- HTTPS で管理ログイン、参加 QR、途中参加、カメラによる売買、再送・再読込、自然終了、公開前の順位非表示、結果公開、再試合を確認。iOS Safari・Android Chrome・PC 投影で検証する。同じブラウザでリビジョン切替後に残高と期限が維持されることを確認する。
- [Q2 の条件](test-plan.md) で40人＋管理＋投影を600秒接続する。応答時間、エラー数、DB 読み書き量を記録する。不整合・二重消費・未復旧エラーがあれば公開を止める。第三者にも README から進行を再現してもらう。

## 4. 本番と切り戻し

検証済みイメージのダイジェストを指定して本番プロジェクトへ非公開配備する。本番用の実行アカウントとシークレットに差し替え、イメージ取得権限を確認する。公開承認後に参加を開放し、本番 URL の QR を確認する。試合中の更新は避ける。管理画面の投影を避け、参加者にはニックネームを使うよう伝える。

障害時は新規操作を止め、対象プロジェクトと DB の互換性を確認する。直前の正常版があれば次の例で [トラフィックを戻す](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)。初回で正常版がない場合は公開を停止する。DB は自動で巻き戻らない。試合を削除せず、必要なら管理画面から新しい試合を作る。

```powershell
gcloud.cmd run services update-traffic cpay --project PROJECT_ID --region asia-northeast1 --to-revisions GOOD_REVISION=100
```

終了後は管理者ログアウト、一般アクセス停止、費用確認、合意した期日での試合・配下の参加者や履歴・セッションの削除を行う。ログや証跡に Cookie、鍵、パスワードを残さない。

## 検証環境の記録（2026-12-16）

- 対象は cpay-stg-261216-fb627f の asia-northeast1、サービス cpay。認証必須。初回リビジョン cpay-00001-4cj、切替試験後 cpay-00002-wq4。試験内容は [D3・D4](tasks.md) を参照。
- 検証イメージは `asia-northeast1-docker.pkg.dev/cpay-stg-261216-fb627f/cloud-run-source-deploy/cpay@sha256:e7409d655deeb2d92c505b3ed548d3c7b3822e83b9304a8b5923114550dc5158`。本番候補にする前に Q2・Q3 を確認する。

検証環境は利用者の指示で一時公開中。2026-12-16 に v0.7（debb464、ビルド 5b40ae93-a830-4b76-9102-988d8ca7563f）を cpay-v07-debb464 に反映。旧室のルールは保持。終了の指示時は検証サービスの allUsers に対する roles/run.invoker を解除し匿名アクセス拒否を確認する。
