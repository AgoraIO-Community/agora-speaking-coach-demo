# Agora 多言語スピーキングコーチ デモ

## マネージド TTS 実験ブランチ

既定は Agora 管理の ARES → GPT-4.1 mini (`gpt-4.1-mini`) → MiniMax `speech-2.8-turbo` です。OpenAI や TTS のキーは不要で、reasoning や service-tier パラメーターは送信しません。ビルド前に `NEXT_PUBLIC_TTS_PROVIDER=cartesia` を指定すると管理型 Cartesia `sonic-3.6` を使用できます。独立したまとめには `NEXT_GEMINI_API_KEY` が必要です。他のモデルやプロバイダーへの変更には独自キーが必要です。`pnpm run verify:managed` はキーなしの SDK シリアライズを検証します。以前の TTS テストは音声会話全体の検証ではありません。[検証記録](docs/managed-tts-review.md)を参照してください。この節は下記の旧パイプライン説明に優先します。


[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

カリキュラムに基づく、英語話者向けのスピーキング練習コーチです。8 つの言語から言語を選び、レベルとレッスンを選択すると、そのレッスンの目標に沿って指導する音声コーチと声に出して練習できます。コーチは実際に話した内容を訂正し、最後に書面のまとめを表示します。

**[Agora Recipes で他の音声 AI デモを見る →](https://recipes.agora.io/)**

[![Agora](https://img.shields.io/badge/Voice_AI-Agora-099DFD)](https://www.agora.io/en/products/conversational-ai-engine/)
[![Next.js](https://img.shields.io/badge/Next.js-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/docs)
[![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[機能](#features) · [技術構成](#tech-stack) · [ローカル実行](#run-locally) · [Vercel へのデプロイ](#deploy-to-vercel) · [使い方](#how-it-works) · [言語を追加](#add-a-language) · [検証状況](#verification-status) · [制限事項](#limitations) · [よくある質問](#faq) · [出典](#recipe-provenance)

<a id="what-you-can-do"></a>
<a id="features"></a>

## 機能

- 8 言語を表示：スペイン語、フランス語、ギリシャ語、ポルトガル語、日本語、韓国語、中国語（普通話）、ヒンディー語。ドイツ語もレジストリに保持します。
- カリキュラムはデータとして管理されます。初級（Beginner）のレベルが 1 つ、各 2 レッスンからなるユニットが 2 つあります。各レッスンには can-do 形式の学習目標、語彙 6 語、文法または用法の要点 1 つ、4 行の手本となる会話、そしてよくある誤りの例 2 件が含まれます。
- ギリシャ語、ヒンディー語、日本語、韓国語では、レッスン内容を表示するすべての箇所で、原文の表記、ローマ字表記、英語の意味を併せて示します。
- レッスンを画面に表示しながらリアルタイムの音声練習を行えます。コーチはそのレッスンに沿って指導し、既定では英語で説明します。練習を目標言語のみで行うのは、没入型練習を明示的に依頼した場合に限られます。認識できない発話があった場合は、もう一度言うよう求めます。
- 練習言語の単語は英語の文に混ぜ込まず、単独で発音されます。コーチは `speak` ツールを通じて、それらを原文の表記で送ります。
- リアルタイムの文字起こしと、レッスンの 6 つの表現を後について練習できるカードの一覧を表示します。カードは認識された文字起こしに基づき、「Coach said it」「You said it」「On your own」と表示されます。レッスンデータに記載された表記のゆれや、学習者の発話が終わった時点での近い一致（near-miss）も認められます。近い一致には「The coach understood you」と表示されます。
- 文字起こしから導かれる小さなゲーム要素があります。各レッスンには 3 つのタスクがあり、最大 3 つの星が灯ります。3 つすべてが灯ると **Play the scene** が解放されます（コーチがレッスンの役になりきって演じ、そこでタスクを達成するとシーンメダルを獲得できます）。バッジは実際に行った練習を記録します。獲得したものが取り消されることはなく、点数もありません。
- 進捗はこのブラウザーにのみ保存されます。最高の星の数、シーンメダル、言えたカード、練習した日、バッジが対象です。文字起こし、引用、フィードバックは一切保存されません。**Clear saved progress** で削除できます。
- 任意の表示名（「Call me」）を設定でき、コーチがその名前で呼びかけます。
- レッスン切り替え機能があります。レッスンを変更すると、同じチャンネルでコーチが再起動します。言語とレベルはセッションごとに固定されます。
- セッション終了時に書面のまとめを表示します。内容は、扱ったレッスン、あなたが産出した表現、1 つの良い点、実際の発話を引用した最大 2 つの改善点、そして次に学ぶことを提案するレッスンです。
- 正直なフィードバックを心がけています。フィードバックは認識されたテキストに基づきます。発音、アクセント、流暢さの採点は行わず、学習者に CEFR、JLPT、TOPIK などのレベルを割り当てることもありません。学習フレームワークはレッスンを整理するためにのみ使われます。

## 技術構成

- **フロントエンド：** Next.js、React、TypeScript、採用した agent-ui のソースコード（[第三者の権利表記](THIRD_PARTY_NOTICES.md)を参照）。
- **音声 AI：** Agora Conversational AI、`agora-agents` SDK、RTC、RTM。
- **音声パイプライン：** Agora を介したカスケード方式。英語と練習言語だけを聞き取る Agora ARES 音声認識 → コーチのテキストモデル（既定は Gemini `gemini-3.6-flash`。評価用に OpenAI、Anthropic、xAI も選択可能）→ Gemini TTS（`gemini-3.8-flash-tts`、音声 `Aoede`）。練習言語の単語は英語の応答の中には決して入れません。モデルは原文の表記のテキストで `speak` ツールを呼び出し、このアプリの `/api/coach-speak` がそれを検証して、別の発話として話すよう Agora に依頼します（[speak ツールの仕組み](#how-the-speak-tool-works)を参照）。
- **まとめ：** セッションごとに 1 回、REST 経由で Gemini API（`gemini-3.5-flash-lite`）にテキストリクエストを送ります。
- **デザイン：** 「sound stage」（ステージ）テーマ（ミッドナイトインディゴのステージ、角丸のサーフェス、アクセントカラーごとに役割を 1 つ）。採用した UI ソースに対して、`styles/agent-ui/stage-theme.css` と `app/globals.css` のデザイントークンと上書き用 CSS として実装しています。フォントファイルは同梱していません。

<a id="quick-start"></a>
<a id="run-it"></a>
<a id="try-it"></a>
<a id="conversation"></a>

## はじめに

Node.js 24（`.nvmrc` を参照）、pnpm 9.15.9、Conversational AI を有効にした [Agora プロジェクト](https://console.agora.io/)、<https://aistudio.google.com/apikey> で取得した Google AI Studio の API キー、そしてこのアプリの公開 HTTPS URL（デプロイ先、またはローカル開発では `ngrok http 3000` などのトンネル）が必要です。Agora のクラウドが `speak` ツールを実行するためにこのアプリを呼び出すからです。

### ローカル実行

#### 方法 1：Agora CLI

[Agora CLI](https://github.com/AgoraIO/cli) を使うと、プロジェクトの作成と Agora の認証情報の書き込みを自動で行えます。

```bash
agora init speaking-coach --recipe agora-speaking-coach-demo --project <your-project-id>
cd speaking-coach
```

`agora init` は recipe のスキャフォールド（git 履歴なし）をクローンし、`.env.local` と `.agora/project.json` を書き込みます。Gemini のキーと公開 URL は認識しないため、手動で追加してください。

```dotenv
NEXT_GEMINI_API_KEY=your_google_ai_studio_key
NEXT_PUBLIC_BASE_URL=https://your-tunnel.ngrok.app
```

CLI は公開済みの recipe のスキャフォールドを使うため、このリポジトリより古い場合があります。このソースをそのまま実行するには、このリポジトリをクローンし、方法 2 を利用してください。

#### 方法 2：手動セットアップ

このリポジトリをクローンまたはダウンロードし、そのディレクトリでターミナルを開きます。

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

[Agora Console](https://console.agora.io/) でプロジェクトを作成または選択します。**Manage credentials** を開き、**App ID** と **Primary certificate** を `.env.local` にコピーします（[手順](https://docs.agora.io/en/introduction/console-setup)）。Google AI Studio のキーも合わせて設定します。

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
NEXT_GEMINI_API_KEY=your_google_ai_studio_key
NEXT_PUBLIC_BASE_URL=https://your-tunnel.ngrok.app
```

| 変数 | スコープ | 必須 | 用途 |
|---|---|---|---|
| `NEXT_PUBLIC_AGORA_APP_ID` | 公開（ビルド時と実行時） | はい | Agora プロジェクトの App ID |
| `NEXT_AGORA_APP_CERTIFICATE` | サーバーのみ | はい | RTC/RTM と Conversational AI のトークンに署名する。`NEXT_TOOL_TOKEN_SECRET` が未設定の場合は speak ツールのトークンにも署名する |
| `NEXT_GEMINI_API_KEY` | サーバーのみ | はい | 1 つのキーで Gemini TTS（コーチの声）、既定の Gemini コーチモデル、まとめのルートに使う |
| `NEXT_PUBLIC_BASE_URL` | 公開 URL（サーバー実行時） | はい | このアプリの公開 HTTPS URL。Agora は `speak` ツールのために `<url>/api/coach-speak` を呼び出すため、`localhost` では動作しない。デプロイ先かトンネルを使う |
| `NEXT_LLM_PROVIDER` | サーバーのみ | いいえ | 評価用のコーチモデル：`gemini`（既定）、`openai`、`anthropic`、`xai`。そのプロバイダーのキーが未設定の場合、不足しているキーを示すエラーで開始に失敗する |
| `NEXT_LLM_MODEL` | サーバーのみ | いいえ | 選択したプロバイダーの既定モデルを上書きする（`lib/runtime-profile.ts` の `LLM_PROVIDERS` を参照） |
| `NEXT_OPENAI_API_KEY` | サーバーのみ | `NEXT_LLM_PROVIDER=openai` のとき | OpenAI のキー |
| `NEXT_ANTHROPIC_API_KEY` | サーバーのみ | `NEXT_LLM_PROVIDER=anthropic` のとき | Anthropic のキー |
| `NEXT_XAI_API_KEY` | サーバーのみ | `NEXT_LLM_PROVIDER=xai` のとき | xAI のキー |
| `NEXT_TOOL_TOKEN_SECRET` | サーバーのみ | いいえ | App Certificate の代わりに、セッションごとのツール用トークンに署名する |
| `NEXT_GEMINI_RECAP_MODEL` | サーバーのみ | いいえ | 既定値 `gemini-3.5-flash-lite` を上書きする |
| `PROGRESS_STORE` | サーバーのみ | いいえ | `off`（既定）、`memory`、`file`：ブラウザーに保存された進捗を、匿名の Cookie ごとにサーバーへ任意でミラーする。ログイン機能ではない。`memory` はサーバーインスタンスごと、`file` は書き込み可能なディスクが必要なため、どちらもサーバーレスや複数インスタンスの環境には向かない |
| `PROGRESS_STORE_DIR` | サーバーのみ | いいえ | `PROGRESS_STORE=file` のときのディレクトリ（既定 `.scenario-data/progress`） |
| `NEXT_TASK_JUDGE` | サーバーのみ | いいえ | `1` にすると、カードの一致に加えて、まとめ用のテキストモデルが学習者の終わった発話の意味からタスクを達成済みにできる |
| `NEXT_COACH_TOOLS` | サーバーのみ | いいえ | 実験的で、実際のセッションでは未テスト：`1` にすると、`speak` に加えて読み取り専用ツール `get_lesson_progress` を追加する |

音声は意図的に環境変数では設定しません。`lib/runtime-profile.ts` の `RUNTIME_PROFILE.tts.voice` を変更するか、言語パックに `voice` を設定してください。App Certificate やプロバイダーのキーは、ブラウザーのコードに決して含めないでください。テンプレートは [env.local.example](env.local.example) を参照してください。既存の `.env.local` は保持してください。

#### アプリを起動

```bash
pnpm run doctor
pnpm run dev
```

[http://localhost:3000](http://localhost:3000) を開き、言語、レベル、レッスンを選択して **Start practice** を押し、マイクの使用を許可します。ページ自体はセッションを開始せず、マイクの許可も求めません。まとめを表示するには、終了ボタン（**End conversation**）で会話を終了します。各セッションは 10 分後に自動的に終了します。続けるには、もう一度開始してください。

`pnpm run doctor` は Node のバージョンを確認するため、Node 24 以外のリリースでは失敗します。

### npm で作成

```bash
npx agora-speaking-coach-demo@latest my-app
cd my-app
```

その後は上記の手順に従ってください。作成先は新規または空のディレクトリである必要があります。生成ツールは依存関係のインストールや認証情報の設定を行いません。`@latest` は npm の最新公開版を指すため、このリポジトリとは異なる場合があります。メンテナー向けの情報は [npm リリースと Vercel 自動化](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md)（英語）を参照してください。

### 検証

```bash
pnpm run verify
```

このコマンドは順に `doctor`、`verify:template`、`lint`、`typecheck`、`verify:api`、`verify:conversation`、`verify:signal`、`verify:inspection`、`verify:scenario`、`verify:curriculum`、`verify:coaching`、`verify:game`、`verify:progress`、`build` を実行します。`pnpm run verify:docker` はコンテナをビルドして起動するもので、別途実行します。

<a id="deployment"></a>

### Vercel へのデプロイ

[![Vercel にデプロイ](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-speaking-coach-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE%2CNEXT_GEMINI_API_KEY%2CNEXT_PUBLIC_BASE_URL&envDescription=Agora%20App%20ID%20and%20App%20Certificate%20from%20Agora%20Console%20%28enable%20Conversational%20AI%20for%20the%20project%29%20and%20a%20Google%20AI%20Studio%20API%20key.&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-speaking-coach-demo&repository-name=agora-speaking-coach-demo)

1. ボタンを押して、このリポジトリを自分の Git アカウントにクローンし、Vercel にインポートします。
2. **Next.js** と Node.js 24 を選択します。
3. **Environment Variables** に `NEXT_PUBLIC_AGORA_APP_ID`、`NEXT_AGORA_APP_CERTIFICATE`、`NEXT_GEMINI_API_KEY`、`NEXT_PUBLIC_BASE_URL`（そのデプロイ自身の `https://` URL）を追加し、デプロイします。文字起こし用に話された行はサーバーインスタンスごとにメモリに保持されるため、複数インスタンスの環境では文字起こしのフォールバックが一部の行を取りこぼすことがあります（[制限事項](#limitations)を参照）。

Community の公式デモは、検証に成功した後に GitHub Actions で本番環境へデプロイされます。README やドキュメントのみの変更ではデプロイされません。`main` 上のアプリ、静的アセット、依存関係、ビルド設定の変更でデプロイされます。認証情報、パスフィルター、手動デプロイについては、[メンテナー向けのデプロイ設定](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions)（英語）を参照してください。本番デプロイの workflow は Community リポジトリでのみ実行されます。

### Docker

```bash
docker build --build-arg NEXT_PUBLIC_AGORA_APP_ID=YOUR_AGORA_APP_ID -t agora-speaking-coach-demo:local .
docker run --rm -p 3000:3000 --env-file .env.local agora-speaking-coach-demo:local
```

App ID はビルド時にブラウザーのバンドルへ埋め込まれます。App Certificate、プロバイダーのキー、`NEXT_PUBLIC_BASE_URL` は、コンテナの実行時にのみ渡されます。

<a id="how-it-works"></a>

## 使い方

画面は 2 つあります。

1. **ランディングと設定。** 言語、レベル、ユニット、レッスンを選択します。レッスンのプレビューには、選択したレッスンの学習目標、語彙、文法の要点、手本の会話、よくある誤りが表示されます。**Start practice** が唯一の主要な操作です。
2. **Agent 画面。** レッスンバーに現在のレッスンと学習目標が表示されます。組み込みのリアルタイム文字起こしと、レッスンの新しい単語や表現のカード一覧が並んで表示されます。レッスン切り替えと音声ドックが画面を完成させます。**End conversation** の後は、同じ領域に書面のまとめが表示されます。

開始すると、ブラウザーは RTC/RTM の複合トークンを取得し、選択した言語、レベル、レッスンを添えてサーバーに管理対象の Agent の招待を依頼します。サーバーは、そのレッスン 1 つに基づくコーチの指示と、前後のレッスンを 1 行ずつ要約した内容を組み立て、`speak` ツールを付けたカスケード方式の Agent（ARES → コーチモデル → Gemini TTS）を起動します。ブラウザーは RTC を通じてマイク音声を送信し、RTM を通じて文字起こし、Agent の状態、エラーを受け取ります。

<a id="how-the-speak-tool-works"></a>

### speak ツールの仕組み

1 つの TTS 音声が、ギリシャ語の単語を混ぜ込んだ英語の文を読み上げると、ギリシャ語の発音が崩れます。そのため、コーチは通常の応答に練習言語のテキストを書きません。コーチの 1 ターンは次のとおりです。

1. ARES が学習者の発話を文字起こしします（英語と練習言語のみ。レッスンの 6 つの表現をキーワードとして使用）。
2. コーチモデルが英語の応答を書きます。たとえば "Here's the phrase for good morning. Listen, then say it back." と書き、`{ "text": "Καλημέρα", "language": "el" }` で `speak` を呼び出します。
3. Agora はこのツールをインラインの REST 呼び出しとして実行します：`POST <NEXT_PUBLIC_BASE_URL>/api/coach-speak?channel=…&lang=el`。チャンネルと言語に紐づいたセッションごとの bearer トークンが付きます。
4. ルートはトークンを確認し、セッションの言語で最大 160 文字のテキストだけを受け付けます。ギリシャ語、ヒンディー語、日本語、韓国語では、その言語の文字で書かれたテキストのみを受け付けます（ローマ字表記は拒否されます）。次に、優先度 `APPEND` で Agora の Agent の `speak` エンドポイントを呼び出し（Agora のドキュメントでは「現在のやり取りが終わった後にメッセージを読み上げる」と説明されています）、モデルにターンを終えるよう伝えます。
5. Agora の TTS がまず英語の応答を話し、その後、キューに入ったギリシャ語を独立したリクエストとして話します。Gemini TTS は各リクエストのテキストから言語を判別します。
6. ルートはその行も記録します。ブラウザーは `GET /api/coach-speak` をポーリングし、Agora 自身の文字起こしにその行がまだ出ていなければ、原文の表記でコーチのターンとして文字起こしに表示します。そのため、どちらの場合でも「Coach said it」のマークが機能します。

シーンのラウンドでは、キャラクターのセリフ 1 行が 1 回の `speak` 呼び出しになり、英語の応答は空のままです。ただし、助けを求めたときは短い英語のヒントが入ります。あいさつはモデルを介さず TTS が話すため、英語のみです。

**あなたの名前（任意）。** ランディングページには、コーチの横に小さな「Call me」の吹き出しがあります。そこに入力した名前はこのブラウザーにのみ、保存された進捗と同じローカルストアに保持され、**Clear saved progress** で一緒に削除されます。任意のサーバー側進捗ストアにコピーされることはありません。名前は開始リクエストのたびに `learner_name` として送られます（前後の空白を除去、1 行、最大 40 文字、文字の種類は問わない。無効または空の値は未指定として扱われます）。コーチのプロンプトはそのセッションに限り、区切られた表示名のデータとして名前を受け取り、指示としては扱いません。サーバーは名前をログに記録しません。名前がある場合、練習コーチはその名前であいさつし、ときどき名前で呼びかけます。名前がない場合は、まず何と呼べばよいかを尋ねます。シーンのラウンドでは、キャラクターは役を保ったままで、シーンの中で名乗った場合にのみ名前を知ります。「Me llamo Alex」のような名前のカードでは、自分の名前でそのフレーズを言えば、どの言語でも達成として数えられます。すべての言語の名前カードに入力どおりの名前を表示します（自動音訳なし）。まとめの見出しには名前が使われますが、まとめのモデルには送られません。

コーチは画面に表示されているレッスンに従います。音声で別のレッスンを求めると、画面上で選ぶよう案内します。別のレッスンを選ぶと、Agent が停止し、同じチャンネルで新しい Agent が起動し、会話コンポーネントが再マウントされます。言語とレベルはセッションごとに固定されます。

### 進捗とまとめ

- **カードと星。** `lib/progress.ts` と `lib/game.ts` が、認識された文字起こしの中の表現との一致によってカードとタスクにマークを付けます（記載された表記のゆれ、ラテン文字とギリシャ語の近い一致、非ラテン文字のカードのローマ字読みを含みます）。`NEXT_TASK_JUDGE=1` でない限り、モデルは関与しません。
- **決定的なまとめ。** 扱ったレッスン、あなたが産出した表現、次に学ぶことを提案するレッスンは、`lib/progress.ts` から得られます。
- **書面のまとめ。** 良い点と最大 2 つの改善点は `POST /api/recap` から得られ、このルートが REST 経由で Gemini のテキストモデルを呼び出します。学習者の実際の発話を逐語的に部分文字列として引用していない改善点は、すべて破棄されます。学習者の発話がない場合、まとめには根拠が不十分だと表示され、モデルは呼び出されません。リクエストに失敗した場合、まとめは利用不可と表示されますが、決定的な部分は引き続き表示されます。
- **保存される進捗。** 導出された事実のみ（星、メダル、カードの段階、練習した日、バッジ、任意の表示名）がブラウザーのローカルストレージに保存されます。文字起こしとまとめは現在のページ内にのみ存在し、保存されません。アカウントやデータベースはありません。任意のサーバー側ミラー（`PROGRESS_STORE`）が保存するのも同じ導出された事実です。

### アーキテクチャ

```mermaid
flowchart TB
  Browser[Browser voice workspace] <-->|Audio over RTC| Agent[Agora managed agent]
  Agent -->|Speech to text| ARES[Agora ARES: English + practice language]
  Agent <-->|Text| LLM[Coach model: Gemini by default]
  Agent -->|Text to speech| TTS[Gemini TTS]
  Agent -->|speak tool call| Speak[Next.js /api/coach-speak]
  Speak -->|speak endpoint, APPEND| Agent
  Agent -->|Transcript and events over RTM| Browser
  Browser -->|Spoken lines poll| Speak
  Browser -->|Token, invite, stop| Server[Next.js server]
  Browser -->|Recap request| Server
  Server -->|RTC and RTM tokens| Browser
  Server -->|Start and stop| Agent
  Server -->|Recap text request over HTTPS| GeminiText[Gemini API]
  Curriculum[Curriculum data] -->|Selected lesson| Server
```

所有権、API 契約、カリキュラムのモデルについては [ARCHITECTURE.md](ARCHITECTURE.md) を参照してください。

<a id="add-a-language"></a>

## 言語を追加

言語はデータとして管理されています。言語を追加しても、コンポーネントやルートを変更する必要はありません。

1. `lib/curriculum/` の既存の言語パック（例：`el.ts`）をコピーし、4 つの共通レッスン分の新しい言語の内容を書きます。`id`、`name`、`nativeName`、`recognitionLocale`（Agora のリアルタイム文字起こしの言語表にある、その言語の ARES ロケール）、`framework` を設定します。非ラテン文字の言語では `readingAid` を宣言し、すべての語彙に `reading` を設定します。
2. `lib/lessons.ts` でパックをインポートし、`PRACTICE_LANGUAGES` リストに追加します。これがレジストリ上で必要な 1 行です。
3. `pnpm run verify:curriculum` を実行します。このコマンドは、スキーマ、レッスン数、読み補助、レッスン専用のプロンプトを検証し、コンポーネントやルートが言語名や ID をハードコードしている場合は失敗させます。
4. 使用したフレームワークと、新しいコンテンツの確認事項を `docs/curriculum-sources.md` に追記します。

ピッカー、レッスン画面、カード、プロンプト、あいさつ、認識ロケール、音声、`speak` ツールの言語、リクエストの検証はすべて、このレジストリから導かれます。共通の英語アウトライン（学習目標、場面、学習者のタスク）は `lib/curriculum/skeleton.ts` にあります。

<a id="languages-and-reading-aids"></a>

## 対応言語と読み補助

| 言語 | コード | ARES ロケール | 読み補助 |
|---|---|---|---|
| スペイン語 | `es` | `es-ES` | なし |
| フランス語 | `fr` | `fr-FR` | なし |
| ドイツ語 | `de` | `de-DE` | なし |
| ポルトガル語 | `pt` | `pt-BR` | なし |
| 日本語 | `ja` | `ja-JP` | 修正ヘボン式ローマ字（Modified Hepburn romaji） |
| 韓国語 | `ko` | `ko-KR` | 韓国語のローマ字表記法（2000 年改訂） |
| ギリシャ語 | `el` | `el-GR` | ELOT 743 / ISO 843 式の転写。強勢記号を保持 |
| ヒンディー語 | `hi` | `hi-IN` | IAST に基づく話し言葉のヒンディー語のローマ字表記 |

認識は常にちょうど 2 つの ARES 言語、`en-US` と上記のロケールで行われます。どのロケールも Agora のリアルタイム文字起こしの言語表に含まれています。各言語パックは、その読みの規則を `readingAid.convention` に詳しく記載しています。既定の音声（`Aoede`、Gemini TTS）はすべての言語で共通です。言語パックは独自の `voice` を設定できます。音声を変更するには、言語パックに `voice` を設定するか、`lib/runtime-profile.ts` の既定値を変更してください。ローマ字の読みは画面表示と照合に使われ、モデルには送られません。

### コーチモデルの評価

`NEXT_LLM_PROVIDER` を使うと、同じパイプライン、プロンプト、`speak` ツールのままコーチモデルを切り替えられます。`.env.local` を変更した後は開発サーバーを再起動してください。4 つとも Agora 自身の LLM 連携を使います。

| プロバイダー | `NEXT_LLM_PROVIDER` | キー | 既定のモデル | Agora からの呼び出し方 |
|---|---|---|---|---|
| Google Gemini | `gemini`（既定） | `NEXT_GEMINI_API_KEY` | `gemini-3.6-flash` | `Gemini` クラス、`style: "gemini"`、streamGenerateContent |
| OpenAI | `openai` | `NEXT_OPENAI_API_KEY` | `gpt-4.1-mini` (Agora managed) | `OpenAI` クラス、chat completions |
| Anthropic | `anthropic` | `NEXT_ANTHROPIC_API_KEY` | `claude-haiku-5-5` | `Anthropic` クラス、`style: "anthropic"`、Messages API |
| xAI | `xai` | `NEXT_XAI_API_KEY` | `grok-4.20-0309-non-reasoning` | xAI の OpenAI 互換 URL に対する `OpenAI` クラス、`vendor: "xai"` |

`NEXT_LLM_MODEL` で実行ごとにモデルを上書きできます。既定値は `lib/runtime-profile.ts` の `LLM_PROVIDERS` にあります。

<a id="verification-status"></a>

## 検証状況

以下のグループは、意図的に分けて記載しています。

### 1. 自動チェック

これらは静的チェックとモックによるチェックであり、Agora や Google には接続しません。次のチェックはすべて合格しています：`lint`、`typecheck`、`verify:template`、`verify:api`、`verify:conversation`、`verify:signal`、`verify:inspection`、`verify:scenario`、`verify:curriculum`、`verify:coaching`、`verify:game`、`verify:progress`、`build`。`doctor` は Node 24 であることを確認し、それ以外の Node バージョンでは失敗します。このバージョンでは `verify:docker` は実行していません。

### 2. モックによる動作確認

- `verify:api` は、ネットワーク転送を傍受した状態で実際の `agora-agents` SDK のシリアライズを実行し、招待、停止、トークンの動作を確認します。トークンの有効期間 600 秒も含みます。カスケード方式の開始リクエストの本文（`asr.vendor: ares` と、`en-US,<locale>` の `asr.language` およびレッスンのキーワード、プロンプトを `system_messages` に入れ `speak` ツールだけを持つ Gemini の `llm`、Gemini の `tts`）を固定し、傍受した Agora の `speak` と `list` エンドポイントに対して `/api/coach-speak` を実行します（トークンの紐づけ、検証、`APPEND`、失敗時の処理、ブラウザーからの読み取り）。
- `verify:conversation` は、4 つのコーチモデルプロバイダーすべてのリクエスト形式と、キー不足時のエラーを固定します。
- `verify:coaching` は、speak の行が文字起こしにどう統合されるか、またそれらがコーチの発話とまったく同じように「Coach said it」とカードの段階をマークすることを確認します。
- `verify:coaching` は、傍受した転送を使ってまとめのルートを呼び出します。学習者の発話がない場合はリクエストを送らず、失敗時は利用不可のまとめを返し、根拠のない引用は破棄されることを確認します。
- `verify:game` と `verify:progress` は、カードとタスクの一致判定、星、メダル、バッジ、保存された履歴のマージ、任意のサーバー側ストア、コーチツールの切り替えを対象とします。

### 3. 実際のセッション

このパイプラインで以前に行った実際のセッションで、Gemini のコーチモデルへのリクエストにリクエスト形式の不具合が見つかりました。不具合は修正され、リクエストはベンダーの API に対して直接再検証しましたが、修正後にエンドツーエンドの実際のセッションはまだ完了していません。

未検証の項目：

- 各言語が Gemini TTS でどう聞こえるか。
- この SDK バージョンから送るカンマ区切りの ARES 言語リストを Agora が受け付けるか（Agora はこの形式をドキュメントに記載していますが、SDK は単一のタグしか書き込まないため、アプリがリクエストを補完しています）、また ARES がなまりのある初学者の発話をどの程度聞き取れるか。
- 各コーチモデルが確実に `speak` を呼び出し、英語の応答に練習言語の単語を入れず、ツールの結果を受け取った後にターンを終えるか。
- 発話の順序：Agora の `APPEND` が、ドキュメントの文言が示唆するとおり、ツール呼び出し後のモデルのテキストを待つかどうか。
- Agora が `speak` による読み上げについて文字起こしのイベントを出すかどうか（ブラウザー側のフォールバックはどちらの場合にも対応します）。
- Agora 経由で OpenAI の既定モデルに `reasoning_effort: none` が受け付けられるか、また Gemini と Anthropic のスタイルでのツール呼び出し（Agora のプロバイダーのページにはツールの記載がありません）。
- 割り込みとバージイン。
- 実際の Agora 環境での、レッスン変更時の同一チャンネルでの Agent の再起動。
- 実際のブラウザーセッションでの、マイク権限の拒否、接続失敗、停止・再開時のクリーンアップ（インラインの起動失敗表示を除く）。
- Docker（`verify:docker` は未実行）。

### コンテンツレビュー

すべてのレッスン内容、ローマ字表記、誤りの例は、ネイティブスピーカーによるレビューなしに機械的に作成されました。[docs/curriculum-sources.md](docs/curriculum-sources.md) には、フレームワークの検証上の制限と、ネイティブスピーカーによるレビューが必要な項目が記載されています。そのファイルでは、フレームワークの参照がそれぞれ検証済みか未検証かを個別に示しています。そのファイルに別段の記載がある場合は、検証済みとして読まないでください。

### 実演の手順

[docs/demo-walkthrough.md](docs/demo-walkthrough.md) は、実際の動作確認を行うための手順書です。観察結果を記録するための空欄があります。

<a id="limitations"></a>

## 制限事項

- フィードバックは認識されたテキストに基づきます。発音、アクセント、流暢さは評価せず、熟達度のレベルも割り当てません。
- カードのマークはモデル自身の文字起こしに基づきます。一致判定は、記載された表記のゆれ、アクセントなしのラテン文字とギリシャ語、近い一致、ローマ字読みに対応していますが、それ以外の表記のゆれや、2 つの発話にまたがる表現は検出されません（[docs/curriculum-sources.md](docs/curriculum-sources.md) を参照）。
- 言語ごとに初級のレベル 1 つ、4 レッスンです。
- 10 分の制限はブラウザーで適用されるもので、サーバー側の上限ではありません。
- サンプルのトークン、招待、停止のルートは、本番環境のログインや不正利用対策ではありません。
- まとめ、TTS、コーチのモデルは第三者のサービスです。そのデータの取り扱いは、このソースの範囲外です。
- Agora は Agent ごとに 1 つの TTS 音声を使い、その `speak` エンドポイントには言語や音声のオプションがないため、英語と練習言語は同じ Gemini TTS の音声で話されます。各 `speak` の行はその言語だけを含む独立したリクエストとして TTS に届き、Gemini TTS がテキストから言語を判別します。発話ごとの言語パラメーターはありません。
- `speak` ツールには公開 URL が必要なため、ローカル開発ではトンネルが必要です。
- 話された行と実行中の Agent の ID はサーバーのメモリに保持されます。複数インスタンスの環境では、ルートは Agora の list エンドポイントで Agent を見つけますが、文字起こしのフォールバックは別のインスタンスが記録した行を取りこぼすことがあります。
- 音声は以前の MiniMax の音声に代わって Gemini TTS を使用しています。言語ごとの音声 ID はありません。
- 任意のサーバー側ストア（`PROGRESS_STORE=memory`、実験的な進捗ツール）も 1 つのサーバープロセス内にあります。

<a id="faq-and-limitations"></a>

## よくある質問

### 何と言えばよいですか？

コーチの最初のプロンプトに従ってください。たとえば「Greet someone and give your name」（あいさつして名前を名乗る）というレッスンでは、隣の人にあいさつし、カードの表現を使って自分の名前を言います。

### 何がシミュレーションですか？

ロールプレイはフィクションです。注文や予約などの操作は行われません。このブラウザーに保存されるのは、わずかな進捗の情報だけです。フィードバックは認識されたテキストだけに基づきます。発音スコアやレベル評価はありません。

### 音声セッションを開始できないのはなぜですか？

ブラウザーのマイク権限、選択中の入力デバイス、Agora の App ID と App Certificate、プロジェクトの Conversational AI の利用権限、`NEXT_GEMINI_API_KEY`、`NEXT_PUBLIC_BASE_URL`（このアプリに到達できる公開 URL）、そして `NEXT_LLM_PROVIDER` を設定している場合はそのプロバイダーのキーを確認してください。ブラウザーでは localhost または HTTPS を使用します。ローカル設定を確認するには `pnpm run doctor` を実行し、その後ページのエラーメッセージに従って再試行してください。

### 会話のコピーを保存できますか？

はい。ヘッダーの Inspector を開き、**Export session evidence** を選ぶと、現在または直前の通話を JSON としてダウンロードできます。次の通話を始める前、またはページを再読み込みする前にエクスポートしてください。

<a id="customize"></a>

### このデモを自分の用途に合わせるにはどうすればよいですか？

共通のレッスンの骨組み `lib/curriculum/skeleton.ts`、`lib/curriculum/` の言語パック、`lib/agent-config.ts` のコーチの指示、`lib/runtime-profile.ts` のモデル、音声、プロバイダーの既定値を編集します。`speak` ツールの契約は `lib/speak-tool.ts` にあります。ツールや検索機能を追加するには、[RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm)、[ツール呼び出し](https://docs.agora.io/en/ai/build/tools/custom-tools)、[MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools) を参照してください。[Agent 設定](app/api/invite-agent/route.ts) ではツールがすでに有効になっています。

<a id="recipe-provenance"></a>

## 出典

- **以前のバージョン：** 0.1.5 までのこの recipe は、スペイン語、フランス語、ドイツ語のコーチで、Deepgram、OpenAI、MiniMax を連結したパイプラインを使用し、言語ごとに 9 つのフレーズがありました。
- **パイプラインの参考：** Gemini Live を使った音声対音声の版では、英語から切り替えたときに目標言語の単語の発音が崩れたため、speak ツールを使うこのカスケード方式のパイプラインに移行しました。カスケードは、インストール済みの `agora-agents` 2.14 SDK の型定義、Agora の [speak エンドポイント](https://docs.agora.io/en/api-reference/api-ref/conversational-ai/speak)、[ARES](https://docs.agora.io/en/ai/models/asr/ares)、[Gemini TTS](https://docs.agora.io/en/ai/models/tts/gemini) と各 LLM プロバイダーのページ、そして以前の recipe での ARES の言語の扱いに従っています。
- **以前のバージョンから引き継いだ要素：** RTC/RTM のライフサイクル、トークンの扱いとトークン有効期間の回避策、割り込み処理、クリーンアップ、10 分の制限、Inspector、Build、FAQ、採用した UI ソースと帰属表示、Docker。

## ライセンスと帰属

[MIT License](LICENSE) の下で公開しています。[第三者の権利表記](THIRD_PARTY_NOTICES.md)を保持してください。

## 関連リンク

- **[Recipes](https://recipes.agora.io/)：** Agora のデモと連携例を探せます。
- **[Docs](https://docs.agora.io/en/ai)：** 音声 Agent の構築と拡張について学べます。
- **[Console](https://console.agora.io/)：** プロジェクトを作成し、認証情報と使用量を管理します。

直近の字幕はコーチの下に表示されます。小さな Transcript ボタンで会話全体を開けます。カードには原文・読み方・意味を同時に表示します。ギリシャ語には英語話者向けの近似的な発音ガイドを追加し、大文字で強勢を示します。IPAではなく、母語話者による確認は未実施です。


画面ルートは `/`（設定）、`/practice`（練習）、`/recap`（まとめ）です。共有レイアウトがセッションを保持します。セッションのない状態で練習・まとめに直接アクセスすると、マイクを起動せず設定画面に戻ります。練習から離れる際は既存の停止処理を使用し、失敗時は練習を維持します。まとめは現在のタブ内だけに保持され、再読み込みでは失われます。カードの色付きハイライト、単語ごとのハイライト、達成バッジを復元し、発音ガイドは常に表示します。


言語選択の順序は `lib/lessons.ts` の `DISPLAY_LANGUAGE_IDS` で管理します。スペイン語、フランス語、ギリシャ語、ポルトガル語、日本語、韓国語、中国語（普通話）、ヒンディー語を表示し、ドイツ語は全言語レジストリに保持します。普通話には簡体字と声調付きピンインによる初級4課を追加しました。母語話者によるレビューと実音声の検証は未実施です。

すべての言語の名前カードに入力どおりの名前を表示します（自動音訳なし）。韓国語は外国名の語尾を推測しない定型表現を使います。


ホーム画面の横向き学習パスと選択中のレッスンを1つのパネルにまとめました。左右の矢印または番号で切り替えます。保存済みの3つ星レッスンに完了マークを表示し、連続して完了した区間から次のレッスンまで実線で結びます。先のレッスンを見ると未完了区間を黄色い点線で強調します。閲覧だけで保存済み進捗は変わりません。6枚の単語カードがパネルを均等に埋めます。


入力した名前を設定カード、練習カード、文法例文、学習者の会話例、コーチの練習フレーズで共通のレッスンデータから反映します。コーチ役の名前と明示された誤り例は架空のままです。名前は現在のサイトのブラウザーストレージにのみ保存されます。ホーム画面のパネルは独立した描画レイヤーで、背景アニメーションによる文字の欠落を防ぎます。
