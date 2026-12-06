# birth-finance-app（劇団Birth 公演収支管理）

> **2026-12-05 旧スケジュールアプリ廃止（以下の過去記録より優先）**
> Vercelのbirth-schedule-appは本人の最終承認を受け削除済み。現行の運用・LINE・Webhook・Cronはbirth-finance-appのみ。旧URLは廃止。
> 旧リポジトリは参照用に保持し、今後の変更時に旧側のschema同期・ビルド・push・デプロイは不要。共有Neon DBは引き続き基幹の本番DBなので、旧側の.envやスクリプトを読取/実行しない。旧Vercelプロジェクトを自動で作り直さない。

> このファイルは、過去のAIセッションが失われたため、`HANDOFF.md`・ソース・Git履歴から 2026-10-13 に再構成した引き継ぎ文書です。詳細な仕様・ロジック・過去の罠は **`HANDOFF.md`** を必ず併読すること。
> AIエージェント（Codex等）は本ファイル `AGENTS.md` を最初に読むこと。新PCでの環境構築手順は `SETUP.md`。

## 姉妹システム構成（2アプリ共通DB）

劇団Birthの運営用に、役割別で2つのNext.jsアプリを運用している。**同一のNeon PostgreSQL DB**（`ep-wandering-credit-a1iizr7u` / ap-southeast-1 / DB名 neondb）を共有している。

| | birth-finance-app（公演収支管理） | birth-schedule-app（稽古スケジュール） |
|---|---|---|
| ローカル | `C:\ClaudeWorks\birth-finance-app` | `C:\ClaudeWorks\birth-schedule-app` |
| 役割 | 売上CSV取込・キャスト精算・経費・協賛金・グッズ・収支 | 稽古日程・キャスト別の参加可否（OK/NG/時間限定）管理 |
| 本番 | https://birth-finance-app.vercel.app | Vercel プロジェクト `birth-schedule-app`（URLは Vercel で確認） |
| Git | GitHub `kazyss1008-sudo/birth-finance-app`（main） | GitHub `kazyss1008-sudo/birth-schedule-app`（main・private。2026-10-13 に新規作成） |
| Cookie名 | `birth_finance_session` | `birth_schedule_session` |

共有テーブル: users / performances / performance_stages / casts / ticket_back_rules / sales* / expenses / expense_categories / settlements / sponsorships / goods / goods_sales
schedule 専用: `rehearsals`, `cast_schedules`, enum `ScheduleStatus`、および `casts.role_name` 列（schedule 側で追加）

ユーザー(users)・公演(performances)・キャスト(casts)は両アプリで共通。ログインID/パスワードも共通（bcrypt）。

### ⚠ 共通DBの取り扱い注意（最重要）
1. **スキーマの正は「schedule-app の schema.prisma」（finance の上位互換）。** finance 側の schema.prisma は schedule 専用の `rehearsals` / `cast_schedules` / `casts.role_name` / `ScheduleStatus` を知らない。
2. **マイグレーションは finance-app の `prisma/migrations` だけが管理**している（9本）。schedule-app には migrations フォルダが無く、schedule 専用テーブルは `prisma db push` 等で DB に直接作られた経緯と思われる（要確認）。
3. したがって **finance 側から `prisma migrate dev` / `prisma db push` を実行すると、schedule 専用テーブル・列の削除を提案される／実行される危険がある。** 実行前に必ず差分を確認し、`--accept-data-loss` は使わない。
4. 共有テーブルのスキーマ変更をするときは、**両アプリの schema.prisma を同じ内容に揃える**こと。変更後は両アプリをビルド確認する。
5. `package.json` の build は `prisma generate && prisma migrate deploy && next build`。schedule 側は migrations が無いので `migrate deploy` は実質何もしない。
6. 本番DBに直接つながる設定（`.env`）なので、ローカル開発中の書き込みも本番データに反映される。破壊的なスクリプト実行前は必ずユーザーに確認する。
7. 会社ネットワークからは Neon の 5432 ポートに直接接続できない（マイグレーション/seed は自宅 or Vercel 経由）。

### 既知の相違・技術的負債（引き継ぎ時点で発見）
- **Prismaドライバー不一致**: finance は `PrismaNeon`（WebSocket、トランザクション可）。schedule の `lib/prisma.ts` は `PrismaNeonHttp`（トランザクション不可）。schedule 側で `$transaction` や `update+include` を使うと 500 になる恐れがある。必要になったら WebSocket 版へ揃える。
- **セッションCookieの署名**: finance-app は 2026-10-13 に HMAC 署名付きへ対応済み（`lib/session.ts`、`SESSION_SECRET` 使用、middlewareで検証）。**schedule-app は未対応**（Cookie の値が `loginId` そのまま・middleware は認証なし）。schedule-app に導入する場合は、Vercel に `SESSION_SECRET` を新規登録し、finance の `lib/session.ts` を流用できる。公開する画面（キャスト向けURL配布など）の方針を先に決めること。
- **schedule-app の middleware は認証をしていない**（素通し）。各API/ページ側の認証チェック有無は要確認。
- finance の `/quick-expense/[performanceId]` は意図的にログイン不要（公演IDを知っていれば誰でもアクセス可）。

## ユーザーとのコミュニケーション・作業ルール
- ユーザー: 水島 和也（劇団Birthの公演運営担当）。**日本語で応答**する。
- 「私がすべてYesと回答した」と言われたら、質問せずに進める。
- スマホ対応必須（メンバーがスマホで使う）。レイアウト崩れに敏感で、スクリーンショットで確認してもらうことが多い。
- 画面に開発者向けの注記・実装メモを出さない（ユーザー向けの表現にする）。
- ビルド確認（`npx next build`）が通ってから push / デプロイ。
- **Gitのコミット者メールは GitHub の noreply アドレスにする**（PCごとに設定が必要）: `git config user.name "水島 和也"` / `git config user.email "270341803+kazyss1008-sudo@users.noreply.github.com"`。他のメールだと Vercel が「GitHubアカウントと一致しない」としてデプロイを Blocked にする（2026-10-13 に実際に発生）。
- コミットメッセージは日本語。既存履歴は `feat:` / `fix:` + 日本語の要約の形式に合わせる。
- push はユーザーが自分のPCで行うことがある（AI実行環境から GitHub へ push できない場合がある）。その場合は push 用コマンドを案内する。
- Windows 環境（`C:\ClaudeWorks\...`）。**`.env` は開かない・読まない・内容を出力しない・コミットしない**（AI エージェントも同様）。秘密情報（DBパスワード等）を Git・チャット・ログに出さない。
- **ローカルファイルの受け渡しはしない前提**（USB・メール・チャット添付・クラウド共有を使わない）。ソースは GitHub から取得し、`.env` などの秘密情報は新PCで Neon / Vercel の画面から直接作る（`SETUP.md` 3章）。移行後は DB パスワードを再発行して旧PCの `.env` を無効化する（`SETUP.md` 7章）。

## このアプリ（finance）固有の情報

- 技術: Next.js 15.5.x (App Router, TS) / Prisma 6 + `@prisma/adapter-neon`（**`PrismaNeon` WebSocket版必須**。`PrismaNeonHttp` は不可）/ Neon / Vercel(Hobby) / 独自Cookie認証 + bcryptjs
- デプロイ: `main` に push → Vercel 自動デプロイ。事前に `npx next build` で確認。
- 環境変数: `DATABASE_URL`, `DIRECT_URL`, `SESSION_COOKIE_NAME`, `SESSION_SECRET`（ローカル .env と Vercel 両方。現在のローカル .env には DIRECT_URL が無い → ローカルで migrate するなら追加が必要）
- 主画面: /performances（一覧）, /performances/new（4ステップ作成）, /performances/[id]（8タブ: CSV取込/売上/キャスト/バック/グッズ/経費/協賛金/収支）, 精算詳細 `casts/[castId]/settlement`, ギャランティ明細PDF `casts/[castId]/gala`, 予約リスト `reservation-list`（A4横・PDF共有）, /users, /expense-categories, /quick-expense/[performanceId]
- 計算ロジック（バック・ノルマ・収支・CSV取込・時刻はUTCメソッドで表示）は HANDOFF.md 参照。`lib/ticketBack.ts`, `lib/csvImport.ts`。
- 直近の開発（Git履歴 2026-05〜06）: ギャランティ明細PDF（税込明記・ファイル名「[公演名]ギャランティ明細書_[キャスト名]様」）、経費の精算状況フィルタ、予約リストPDF/リピバッジ、精算内訳の表現を一般向けに刷新、等。
- 状態メモ（2026-10-13時点）: Git は main / GitHub と同期済み。署名付きCookie対応済み（本番反映済み）。`HANDOFF.md`（詳細仕様）もコミット済み。


## 2026-10-18 キャスト用ログイン・メール仕様変更（ローカル実装）

詳細・環境変数・本番反映順序は `CAST_SCHEDULE_SETUP.md` を参照。

- 両アプリの `schema.prisma` は現在同一。financeにも既存schedule専用モデルを含めた。追加項目のmigrationはfinance側のみ。本番DBは2026-10-18のfinanceデプロイで反映済み。
- castsにメール、スケジュール用パスワードハッシュ、認証バージョンを追加。収支管理側のキャストタブで一括登録・URLメール送信。
- scheduleの管理者Cookieは署名付きへ変更済み（`admin:`識別子）。`SESSION_SECRET`が必須。旧Cookieは使えずスタッフも再ログインが必要。
- キャストは別Cookie・本人専用APIでログイン/閲覧/保存。既存管理APIはスタッフ認証必須。
- scheduleのPrismaドライバーをWebSocket版`PrismaNeon`へ変更。本人の保存と変更履歴をトランザクション化。
- Resend送信設定とVercel Cronを追加。前日までの本人の変更を翌朝日本時間09時台に1通で通知。Resendの送信設定・実メール確認は別途必要。劇団通知先はtac.birth2003@gmail.com。
- ローカル検証は `prisma generate` と `next build`。`npm run build`はDB migrationを実行するため、検証に使わない。

## LINE更新通知への変更

- 更新通知はメールからLINE公式アカウント `@773bgnjo` へ変更。メール送信設定はキャストへのURL案内にのみ必要。
- `/line-settings` にテスト用個人と本番用グループを別登録する。初期TESTではCronが送信も通知済み更新もしない。テスト送信は常に個人のみ。
- LINE署名を検証する公開Webhook `/api/line/webhook` が「通知登録」の送信元候補を記録し、スタッフが画面で明示選択する。
- 追加migrationはfinance側 `20261018160000_line_notifications` のみ。LINEのトークンとシークレットはVercel Secretへ設定し、コード・チャットへ出さない。

## 2026-11-03 Gmail案内メール

- キャストへのURL案内は `GMAIL_USER` と `GMAIL_APP_PASSWORD` でGmail SMTP送信に対応。送信元はtac.birth2003@gmail.com。設定先はfinanceのVercel Production。
- アプリパスワードは所有者がGoogleで発行しVercelへ直接入力。通常パスワード・秘密値をチャットやログに出さない。詳細はCAST_SCHEDULE_SETUP.md。
- Gmail設定を優先。未設定なら既存Resendを利用可能。SMTPのMessage-IDは固定するが送信重複防止は保証されないため、タイムアウト時は送信済みを確認してから再送する。

## 2026-11-03 LINE差分サマリ

- 共有schemaにScheduleChange.payloadとLineTestDigestを追加。migrationは20261103140000_line_change_summaries（nullable列・新規テーブルのみ）。financeのデプロイで先行反映し、その後scheduleを反映する。
- LINE本文はschedule側でキャスト別・稽古日順に最初→最後の差分を集計し、元に戻した変更を省く。個人テストの確認位置は本番通知と別管理する。
- 2026-11-03: ScheduleStatusにUNDECIDED（未定）を追加しCastSchedule.statusのDBデフォルトを変更。migrations 20261103150000/20261103150100でenum追加とdefault変更を分ける。既存行の状態は変更しない。schedule側は未入力セルを未定として表示し、未定を参加可能数に含めない。
- キャスト案内メールは公演共通URL `/performances/{id}/cast` を配布。キャスト設定画面にも共通URLを表示。同じ公演内の重複メールを保存時に拒否（公演行ロックで一括・部分保存を直列化）。scheduleの共通ログイン公開を先に確認してからfinanceを反映する。旧キャスト別URLは引き続き使用可能。

## 2026-11-22 基幹統合・チケット（未公開）

- 最新の方針はfinanceのINTEGRATION_HANDOFF.md。本番への反映・pushはGo待ち。
- 両schemaは同一。migrationはfinanceの20261122000000_ticket_ledgerだけ。予約・価格snapshot・履歴・メール状態を追加、既存データは保持。
- financeにスケジュール/本人認証/LINE/Cronを移設。旧URLはBIRTH_APP_URL設定後に誘導。未設定時は旧運用を維持。
- 定時配信は共有line_notification_settings.scheduler_ownerとSCHEDULE_CRON_OWNERで制御。初期ownerはschedule。必ず引き継ぎの切替順序を守る。
- 現行.envを開かない。本番テスト書込・migrate deploy・npm run buildによる検証は禁止。隔離コピーと架空APIで検証する。

## 2026-11-22 リリース承認

水島さんから本チャットでGoLiveとリリースの明示承認済み。Go待ちの記述は過去記録。隔離PostgreSQL/実PrismaNeon結合検証と最終ビルド成功。LINE秘密設定移行までは旧scheduleの通知担当を維持し、旧URL誘導は保留。Gmailは所有者設定待ち。実際の反映結果はfinanceのINTEGRATION_HANDOFF.md末尾を参照。
