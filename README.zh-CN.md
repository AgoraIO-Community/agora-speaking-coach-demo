# Agora 多语言口语教练演示

## 托管 TTS 实验分支

默认管线为 Agora 托管 ARES → GPT-4.1 mini (`gpt-4.1-mini`) → MiniMax `speech-2.8-turbo`。默认不需要 OpenAI 或 TTS 密钥，也不发送 reasoning 或 service-tier 参数。构建前设置 `NEXT_PUBLIC_TTS_PROVIDER=cartesia` 可使用托管 Cartesia `sonic-3.6`。独立总结仍使用 `NEXT_GEMINI_API_KEY`。其他模型或供应商覆盖需要自备密钥。`pnpm run verify:managed` 检查无密钥 SDK 序列化；此前 TTS 测试不是完整语音对话验证。详见[验证记录](docs/managed-tts-review.md)。本节优先于下方旧版管线说明。


[English](README.md) | [简体中文](README.zh-CN.md) | [日本語](README.ja.md)

这是一个面向英语母语学习者的课程驱动口语教练。你可以选择八种语言之一、级别和课程，然后与语音教练大声练习。教练会围绕该课程的学习目标进行讲解，纠正你实际说出的内容，并在会话结束时给出书面总结。

**[在 Agora Recipes 上探索更多语音 AI 演示 →](https://recipes.agora.io/)**

[![Agora](https://img.shields.io/badge/Voice_AI-Agora-099DFD)](https://www.agora.io/en/products/conversational-ai-engine/)
[![Next.js](https://img.shields.io/badge/Next.js-black?logo=nextdotjs&logoColor=white)](https://nextjs.org/docs)
[![MIT License](https://img.shields.io/badge/License-MIT-green)](LICENSE)

[功能](#features) · [技术栈](#tech-stack) · [本地运行](#run-locally) · [部署到 Vercel](#deploy-to-vercel) · [工作原理](#how-it-works) · [添加语言](#add-a-language) · [验证状态](#verification-status) · [限制](#limitations) · [常见问题](#faq) · [来源说明](#recipe-provenance)

<a id="what-you-can-do"></a>
<a id="features"></a>

## 功能

- 显示八种语言：西班牙语、法语、希腊语、葡萄牙语、日语、韩语、普通话和印地语。德语仍保留在课程注册表中。
- 课程以数据形式保存：一个初级（Beginner）级别，包含两个单元，每个单元两节课。每节课都有可完成的（can-do）学习目标、六个词汇、一个语法或用法要点、四行示范对话，以及两个常见错误示例。
- 在希腊语、印地语、日语和韩语的课程内容中，凡是显示内容的地方，都会同时提供原文文字、罗马化拼写和英文释义。
- 实时语音练习，并在屏幕上显示课程。教练会按照该课程进行教学，默认使用英语讲解；只有在你明确要求沉浸式练习时，才会切换为仅使用目标语言练习。当教练无法识别你说的内容时，会请你重复一遍。
- 练习语言的词语会单独说出，绝不夹在英语句子中：教练通过 `speak` 工具以原文文字发送这些词语。
- 实时转写文本，以及课程六个表达的卡片栏，可跟随练习。卡片会根据识别出的转写文本标记为 "Coach said it"、"You said it" 或 "On your own"。课程数据中列出的拼写变体，以及学习者已完成发言中的相近（near-miss）匹配也会计入；相近匹配会标注为 "The coach understood you"。
- 基于转写文本的轻量游戏层：每节课有三项任务，最多可点亮三颗星；三颗星全部点亮后会解锁 **Play the scene**（教练以角色身份扮演课程中的角色，在其中完成任务可获得场景奖章），徽章则记录已经发生的练习。已获得的内容不会被收回，也没有分数。
- 进度仅保存在当前浏览器中：最佳星级、场景奖章、你说过的卡片、练习天数和徽章。转写文本、引用和反馈从不保存。**Clear saved progress** 可清除这些进度。
- 可选的显示名称（"Call me"），教练会用它来称呼你。
- 课程切换器。切换课程会在同一频道上重新启动教练；语言和级别在一次会话中保持不变。
- 会话结束时生成书面总结，内容包括：已学习的课程、你说出的表达、一项优点、最多两项改进建议（引用你的真实发言），以及建议的下一节课。
- 如实反馈。反馈基于识别出的文本。不提供发音、口音或流利度评分，也不会为学习者分配 CEFR、JLPT、TOPIK 或其他等级。各类学习框架仅用于组织课程。

## 技术栈

- **前端：** Next.js、React、TypeScript，以及采用的 agent-ui 源代码（参见[第三方声明](THIRD_PARTY_NOTICES.md)）。
- **语音 AI：** Agora Conversational AI、`agora-agents` SDK、RTC 和 RTM。
- **音频处理链路：** 级联式，经由 Agora。Agora ARES 语音识别只识别英语和练习语言 → 教练文本模型（默认为 Gemini `gemini-3.6-flash`；可切换为 OpenAI、Anthropic 或 xAI 以便评估）→ Gemini TTS（`gemini-3.8-flash-tts`，语音 `Aoede`）。练习语言的词语绝不放进英语回复中：模型会以原文文字调用 `speak` 工具，本应用的 `/api/coach-speak` 对其进行校验，并请 Agora 将其作为单独的一句话说出（参见 [speak 工具的工作方式](#how-the-speak-tool-works)）。
- **总结：** 每次会话通过 REST 向 Gemini API（`gemini-3.5-flash-lite`）发送一次文本请求。
- **设计：** "sound stage"（舞台）主题（午夜靛蓝色舞台、圆角界面、每种强调色只承担一种用途），通过 `styles/agent-ui/stage-theme.css` 和 `app/globals.css` 中的设计令牌与覆盖样式实现，基于采用的 UI 源代码。未打包任何字体文件。

<a id="quick-start"></a>
<a id="run-it"></a>
<a id="try-it"></a>
<a id="conversation"></a>

## 快速开始

你需要 Node.js 24（参见 `.nvmrc`）、pnpm 9.15.9、一个已启用 Conversational AI 的 [Agora 项目](https://console.agora.io/)，来自 <https://aistudio.google.com/apikey> 的 Google AI Studio API 密钥，以及本应用的一个公开 HTTPS URL（一个部署地址，或在本地开发时使用 `ngrok http 3000` 等隧道），因为 Agora 云端需要调用本应用来执行 `speak` 工具。

### 本地运行

#### 方式一：Agora CLI

[Agora CLI](https://github.com/AgoraIO/cli) 可以为你创建项目，并写入 Agora 凭据：

```bash
agora init speaking-coach --recipe agora-speaking-coach-demo --project <your-project-id>
cd speaking-coach
```

`agora init` 会克隆 recipe 脚手架（不含 git 历史），并写入 `.env.local` 和 `.agora/project.json`。它不了解 Gemini 密钥和你的公开 URL，因此需要你自行添加：

```dotenv
NEXT_GEMINI_API_KEY=your_google_ai_studio_key
NEXT_PUBLIC_BASE_URL=https://your-tunnel.ngrok.app
```

CLI 使用的是已发布的 recipe 脚手架，可能落后于本仓库。如需运行与本仓库完全一致的源代码，请克隆本仓库并使用方式二。

#### 方式二：手动配置

克隆或下载本仓库，然后在仓库目录中打开终端。

```bash
pnpm install --frozen-lockfile

if [ ! -f .env.local ]; then
  cp env.local.example .env.local
fi
```

在 [Agora Console](https://console.agora.io/) 中创建或选择项目。打开 **Manage credentials**，将 **App ID** 和 **Primary certificate** 复制到 `.env.local`（[操作说明](https://docs.agora.io/en/introduction/console-setup)），并同时填入你的 Google AI Studio 密钥：

```dotenv
NEXT_PUBLIC_AGORA_APP_ID=your_agora_app_id
NEXT_AGORA_APP_CERTIFICATE=your_agora_app_certificate
NEXT_GEMINI_API_KEY=your_google_ai_studio_key
NEXT_PUBLIC_BASE_URL=https://your-tunnel.ngrok.app
```

| 变量 | 范围 | 是否必需 | 用途 |
|---|---|---|---|
| `NEXT_PUBLIC_AGORA_APP_ID` | 公开，构建和运行时 | 是 | Agora 项目 App ID |
| `NEXT_AGORA_APP_CERTIFICATE` | 仅服务端 | 是 | 为 RTC/RTM 和 Conversational AI 令牌签名；未设置 `NEXT_TOOL_TOKEN_SECRET` 时，也为 speak 工具令牌签名 |
| `NEXT_GEMINI_API_KEY` | 仅服务端 | 是 | 一个密钥同时用于 Gemini TTS（教练的语音）、默认的 Gemini 教练模型和总结路由 |
| `NEXT_PUBLIC_BASE_URL` | 公开 URL，服务端运行时 | 是 | 本应用的公开 HTTPS URL。Agora 会调用 `<url>/api/coach-speak` 来执行 `speak` 工具，因此 `localhost` 无效；请使用部署地址或隧道 |
| `NEXT_LLM_PROVIDER` | 仅服务端 | 否 | 用于评估的教练模型：`gemini`（默认）、`openai`、`anthropic` 或 `xai`。如果未设置该提供商的密钥，启动会失败，错误信息会指出缺少的密钥 |
| `NEXT_LLM_MODEL` | 仅服务端 | 否 | 覆盖所选提供商的默认模型（参见 `lib/runtime-profile.ts` 中的 `LLM_PROVIDERS`） |
| `NEXT_OPENAI_API_KEY` | 仅服务端 | `NEXT_LLM_PROVIDER=openai` 时 | OpenAI 密钥 |
| `NEXT_ANTHROPIC_API_KEY` | 仅服务端 | `NEXT_LLM_PROVIDER=anthropic` 时 | Anthropic 密钥 |
| `NEXT_XAI_API_KEY` | 仅服务端 | `NEXT_LLM_PROVIDER=xai` 时 | xAI 密钥 |
| `NEXT_TOOL_TOKEN_SECRET` | 仅服务端 | 否 | 用它代替 App Certificate 为每个会话的工具令牌签名 |
| `NEXT_GEMINI_RECAP_MODEL` | 仅服务端 | 否 | 覆盖默认值 `gemini-3.5-flash-lite` |
| `PROGRESS_STORE` | 仅服务端 | 否 | `off`（默认）、`memory` 或 `file`：按匿名 Cookie 在服务端可选地镜像浏览器中保存的进度。这不是登录功能。`memory` 仅限单个服务器实例；`file` 需要可写磁盘，因此两者都不适合 Serverless 或多实例部署 |
| `PROGRESS_STORE_DIR` | 仅服务端 | 否 | `PROGRESS_STORE=file` 时使用的目录（默认 `.scenario-data/progress`） |
| `NEXT_TASK_JUDGE` | 仅服务端 | 否 | `1`：除卡片匹配外，还允许总结用的文本模型根据学习者已完成发言的含义将任务标记为完成 |
| `NEXT_COACH_TOOLS` | 仅服务端 | 否 | 实验性，尚未在实时会话中测试：`1` 会在 `speak` 之外再添加一个只读的 `get_lesson_progress` 工具 |

语音有意不作为环境变量设置：请修改 `lib/runtime-profile.ts` 中的 `RUNTIME_PROFILE.tts.voice`，或在语言包上设置 `voice`。切勿将 App Certificate 或任何提供商密钥放入浏览器代码中。配置模板参见 [env.local.example](env.local.example)。请保留已有的 `.env.local`。

#### 启动应用

```bash
pnpm run doctor
pnpm run dev
```

打开 [http://localhost:3000](http://localhost:3000)，选择语言、级别和课程，点击 **Start practice** 并允许麦克风访问。页面本身不会启动会话，也不会请求麦克风权限。点击挂断按钮（**End conversation**）结束会话，即可查看总结。每次会话会在 10 分钟后自动结束；如需继续，请再次开始。

`pnpm run doctor` 会检查 Node 版本，因此在任何非 24 版本的 Node 上都会失败。

### 使用 npm 创建

```bash
npx agora-speaking-coach-demo@latest my-app
cd my-app
```

然后按照上述步骤操作。目标目录必须是新建的或为空；生成器不会安装依赖，也不会配置凭据。`@latest` 指向 npm 上最新发布的版本，可能与本仓库不同。维护者请参阅 [npm 发布与 Vercel 自动化](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md)（英文）。

### 验证

```bash
pnpm run verify
```

该命令按顺序运行：`doctor`、`verify:template`、`lint`、`typecheck`、`verify:api`、`verify:conversation`、`verify:signal`、`verify:inspection`、`verify:scenario`、`verify:curriculum`、`verify:coaching`、`verify:game`、`verify:progress` 和 `build`。`pnpm run verify:docker` 会构建并启动容器，需要单独运行。

<a id="deployment"></a>

### 部署到 Vercel

[![部署到 Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAgoraIO-Community%2Fagora-speaking-coach-demo&env=NEXT_PUBLIC_AGORA_APP_ID%2CNEXT_AGORA_APP_CERTIFICATE%2CNEXT_GEMINI_API_KEY%2CNEXT_PUBLIC_BASE_URL&envDescription=Agora%20App%20ID%20and%20App%20Certificate%20from%20Agora%20Console%20%28enable%20Conversational%20AI%20for%20the%20project%29%20and%20a%20Google%20AI%20Studio%20API%20key.&envLink=https%3A%2F%2Fdocs.agora.io%2Fen%2Fintroduction%2Fconsole-setup&project-name=agora-speaking-coach-demo&repository-name=agora-speaking-coach-demo)

1. 点击按钮，将本仓库克隆到你的 Git 账户，并导入 Vercel。
2. 选择 **Next.js** 和 Node.js 24。
3. 在 **Environment Variables** 下添加 `NEXT_PUBLIC_AGORA_APP_ID`、`NEXT_AGORA_APP_CERTIFICATE`、`NEXT_GEMINI_API_KEY` 和 `NEXT_PUBLIC_BASE_URL`（该部署自身的 `https://` URL），然后部署。用于转写的已说出语句按服务器实例保存在内存中，因此在多实例部署中，转写的后备机制可能会遗漏部分语句（参见[限制](#limitations)）。

维护中的 Community 演示站会在验证通过后，使用 GitHub Actions 部署生产环境。仅修改 README 或文档不会触发部署；`main` 分支上的应用、静态资源、依赖和构建配置变更会触发部署。有关凭据、路径过滤器和手动部署，请参阅[维护者部署设置](https://github.com/AgoraIO-Community/agora-speaking-coach-demo/blob/main/docs/npm-release.md#production-website-deployment-with-github-actions)（英文）。生产部署 workflow 仅在 Community 仓库中运行。

### Docker

```bash
docker build --build-arg NEXT_PUBLIC_AGORA_APP_ID=YOUR_AGORA_APP_ID -t agora-speaking-coach-demo:local .
docker run --rm -p 3000:3000 --env-file .env.local agora-speaking-coach-demo:local
```

App ID 会在构建时嵌入浏览器端代码包中。App Certificate、各提供商密钥和 `NEXT_PUBLIC_BASE_URL` 仅在容器运行时提供。

<a id="how-it-works"></a>

## 工作原理

应用有两个视图。

1. **首页与配置。** 选择语言、级别、单元和课程。课程预览会在所选课程旁显示学习目标、词汇、语法要点、示范对话和常见错误。**Start practice** 是唯一的主要操作。
2. **Agent 视图。** 课程栏显示当前课程和学习目标。内置的实时转写与课程新词和短语的卡片栏并排显示。课程切换器和语音控制栏完善了该视图。点击 **End conversation** 后，同一区域会显示书面总结。

开始时，浏览器会获取一个组合的 RTC/RTM 令牌，并请服务端邀请托管的 Agent，同时传入你选择的语言、级别和课程。服务端仅根据该课程构建教练的指令，并附上前一课和后一课的一行摘要，然后启动一个挂载了 `speak` 工具的级联式 Agent（ARES → 教练模型 → Gemini TTS）。浏览器通过 RTC 发布你的麦克风音频，并通过 RTM 接收转写文本、Agent 状态和错误信息。

<a id="how-the-speak-tool-works"></a>

### speak 工具的工作方式

同一个 TTS 语音朗读夹杂着希腊语词语的英语句子时，希腊语的发音会很差。因此，教练从不在常规回复中写入练习语言的文字。教练的一个轮次如下：

1. ARES 转写学习者的发言（仅限英语和练习语言，并以课程的六个表达作为关键词）。
2. 教练模型写出英语回复，例如 "Here's the phrase for good morning. Listen, then say it back."，并以 `{ "text": "Καλημέρα", "language": "el" }` 调用 `speak`。
3. Agora 以内联 REST 调用的方式执行该工具：`POST <NEXT_PUBLIC_BASE_URL>/api/coach-speak?channel=…&lang=el`，并附带一个绑定到该频道和该语言的会话级 bearer 令牌。
4. 路由会校验令牌，只接受该会话的语言、最多 160 个字符；对于希腊语、印地语、日语和韩语，只接受使用该语言文字书写的文本（罗马化拼写会被拒绝）。随后它以优先级 `APPEND` 调用 Agora 的 Agent `speak` 接口（Agora 文档将其描述为"在当前交互结束后播报该消息"），并告知模型结束本轮。
5. Agora 的 TTS 先说出英语回复，再将排队的希腊语作为单独的请求说出。Gemini TTS 会根据每个请求的文本自动检测语言。
6. 路由还会记录这句话。浏览器轮询 `GET /api/coach-speak`，除非 Agora 自身的转写中已经出现这句话，否则会将其以原文文字作为教练发言显示在转写中，因此无论哪种情况，"Coach said it" 标记都能生效。

在场景环节中，每句角色台词都是一次 `speak` 调用，英语回复保持为空；只有当你请求帮助时，才会给出简短的英语提示。问候语由 TTS 直接说出，不经过模型，因此只有英语。

**你的名字（可选）。** 首页上教练旁边有一个小小的 "Call me" 气泡。你在这里输入的名字只保存在当前浏览器中，与已保存的进度存放在同一个本地存储里，**Clear saved progress** 也会将其清除。它永远不会被复制到可选的服务端进度存储中。每次开始请求时，它会作为 `learner_name` 一起发送（去除首尾空白、单行、最多 40 个字符、任何文字均可；无效或空值视为未提供）。教练提示词仅在该会话中获得这个名字，并以带分隔符、标记为显示名称的数据形式提供，绝不作为指令。服务端从不记录它。有名字时，练习教练会用它来问候你，并不时称呼你；没有名字时，教练会先问你希望怎么称呼。在场景环节中，角色会保持角色身份，只有当你在场景中说出名字时才会知道它。在 "Me llamo Alex" 这类名字卡片上，用你自己的名字说出该短语，在所有语言中都会计入。拉丁字母和希腊语卡片还会用拉丁字母书写的名字替换占位符；假名、韩文和天城文卡片则保留占位符。总结标题会使用这个名字，但它不会被发送给总结模型。

教练会跟随屏幕上显示的课程。如果你通过语音要求切换到其他课程，它会提示你在屏幕上选择。选择其他课程会停止当前 Agent，在同一频道上启动新的 Agent，并重新挂载对话组件。语言和级别在一次会话中保持不变。

### 进度与总结

- **卡片与星级。** `lib/progress.ts` 和 `lib/game.ts` 通过匹配识别出的转写文本中的表达来标记卡片和任务（包括列出的拼写变体、拉丁字母和希腊语的相近匹配，以及非拉丁文字卡片的罗马化读音）。除非设置 `NEXT_TASK_JUDGE=1`，否则不涉及任何模型。
- **确定性总结。** 已学习的课程、你说出的表达以及建议的下一节课，均由 `lib/progress.ts` 生成。
- **书面总结。** 优点和最多两项改进建议来自 `POST /api/recap`，该接口通过 REST 调用 Gemini 文本模型。任何引用内容不是学习者真实发言中逐字子串的改进建议都会被丢弃。若没有学习者发言，总结会说明证据不足，且不会调用模型。若请求失败，总结会标记为不可用，但确定性部分仍会显示。
- **已保存的进度。** 只有派生出的事实（星级、奖章、卡片等级、练习天数、徽章以及可选的显示名称）会保存在浏览器的本地存储中。转写文本和总结仅存在于当前页面中，不会被保存。没有账户，也没有数据库；可选的服务端镜像（`PROGRESS_STORE`）存储的也是同样的派生事实。

### 架构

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

有关所有权、API 契约和课程模型，请参阅 [ARCHITECTURE.md](ARCHITECTURE.md)。

<a id="add-a-language"></a>

## 添加语言

语言以数据形式定义。添加语言不需要修改任何组件或路由。

1. 复制 `lib/curriculum/` 中的一个现有语言包（例如 `el.ts`），并为四节共享课程编写新语言的内容。设置 `id`、`name`、`nativeName`、`recognitionLocale`（该语言在 Agora 实时转写语言表中的 ARES 区域代码）和 `framework`。对于非拉丁文字，声明 `readingAid`，并为每个词汇提供 `reading`。
2. 在 `lib/lessons.ts` 中导入该语言包，并将其加入 `PRACTICE_LANGUAGES` 列表。这是唯一需要修改的注册行。
3. 运行 `pnpm run verify:curriculum`。它会检查 schema、课程数量、阅读辅助信息和仅限课程的提示词，并且如果组件或路由硬编码了语言名称或 ID，检查会失败。
4. 更新 `docs/curriculum-sources.md`，记录所用框架以及新内容的审核事项。

选择器、课程视图、卡片、提示词、问候语、识别区域代码、语音、`speak` 工具的语言和请求验证均从注册表派生。共享的英文大纲（学习目标、场景、学习者任务）位于 `lib/curriculum/skeleton.ts`。

<a id="languages-and-reading-aids"></a>

## 语言与阅读辅助

| 语言 | 代码 | ARES 区域代码 | 阅读辅助 |
|---|---|---|---|
| 西班牙语 | `es` | `es-ES` | 无 |
| 法语 | `fr` | `fr-FR` | 无 |
| 德语 | `de` | `de-DE` | 无 |
| 葡萄牙语 | `pt` | `pt-BR` | 无 |
| 日语 | `ja` | `ja-JP` | 修订式赫本罗马字（Modified Hepburn romaji） |
| 韩语 | `ko` | `ko-KR` | 韩语罗马字拼写法（2000 年修订版） |
| 希腊语 | `el` | `el-GR` | ELOT 743 / ISO 843 式转写，保留重音符号 |
| 印地语 | `hi` | `hi-IN` | 基于 IAST 的印地语口语罗马化 |

识别始终恰好使用两种 ARES 语言：`en-US` 加上表中的区域代码；所有区域代码都在 Agora 的实时转写语言表中。每个语言包都在 `readingAid.convention` 中完整说明其读音约定。默认语音（`Aoede`，Gemini TTS）由所有语言共用；语言包可以设置自己的 `voice`。要更改语音，请在语言包上设置 `voice`，或修改 `lib/runtime-profile.ts` 中的默认值。罗马字读音显示在屏幕上并用于匹配，但不会发送给模型。

### 教练模型评估

`NEXT_LLM_PROVIDER` 可以在同一条链路、同一份提示词和同一个 `speak` 工具上切换教练模型；修改 `.env.local` 后请重启开发服务器。四者都使用 Agora 自带的 LLM 集成：

| 提供商 | `NEXT_LLM_PROVIDER` | 密钥 | 默认模型 | Agora 的调用方式 |
|---|---|---|---|---|
| Google Gemini | `gemini`（默认） | `NEXT_GEMINI_API_KEY` | `gemini-3.6-flash` | `Gemini` 类，`style: "gemini"`，streamGenerateContent |
| OpenAI | `openai` | `NEXT_OPENAI_API_KEY` | `gpt-4.1-mini` (Agora managed) | `OpenAI` 类，chat completions |
| Anthropic | `anthropic` | `NEXT_ANTHROPIC_API_KEY` | `claude-haiku-5-5` | `Anthropic` 类，`style: "anthropic"`，Messages API |
| xAI | `xai` | `NEXT_XAI_API_KEY` | `grok-4.20-0309-non-reasoning` | `OpenAI` 类，使用 xAI 的 OpenAI 兼容 URL，`vendor: "xai"` |

`NEXT_LLM_MODEL` 可为单次运行覆盖模型。默认值位于 `lib/runtime-profile.ts` 中的 `LLM_PROVIDERS`。

<a id="verification-status"></a>

## 验证状态

下面各组结果有意分开列出。

### 1. 自动检查

这些是静态检查和模拟检查；它们不会连接 Agora 或 Google。以下检查全部通过：`lint`、`typecheck`、`verify:template`、`verify:api`、`verify:conversation`、`verify:signal`、`verify:inspection`、`verify:scenario`、`verify:curriculum`、`verify:coaching`、`verify:game`、`verify:progress` 和 `build`。`doctor` 会检查是否为 Node 24，在其他 Node 版本上会失败。本版本尚未运行 `verify:docker`。

### 2. 模拟行为

- `verify:api` 使用真实的 `agora-agents` SDK 序列化，并通过拦截的网络传输检查邀请、停止和令牌行为，包括 600 秒的令牌有效期。它固定了级联式启动请求体（`asr.vendor: ares`，`asr.language` 为 `en-US,<locale>` 并附带课程关键词；Gemini `llm`，提示词位于 `system_messages` 中，且只有 `speak` 一个工具；Gemini `tts`），并针对拦截的 Agora `speak` 和 `list` 接口运行 `/api/coach-speak`：令牌绑定、校验、`APPEND`、失败处理以及浏览器读取。
- `verify:conversation` 固定了全部四个教练模型提供商的请求结构，以及缺少密钥时的错误。
- `verify:coaching` 检查 speak 语句如何合并到转写中，以及它们标记 "Coach said it" 和卡片等级的方式与教练语音完全相同。
- `verify:coaching` 通过拦截的传输调用总结路由：没有学习者发言时不发出请求，失败时返回不可用的总结，无依据的引用会被丢弃。
- `verify:game` 和 `verify:progress` 覆盖卡片与任务匹配、星级、奖章、徽章、已保存历史的合并、可选的服务端存储以及教练工具开关。

### 3. 实时会话

此前在这条链路上进行的一次实时会话暴露了 Gemini 教练模型请求中的一个请求结构错误。该错误已修复，且已直接针对供应商 API 重新验证了请求，但修复后尚未完成一次完整的端到端实时会话。

未经验证：

- 各种语言通过 Gemini TTS 说出时的听感。
- Agora 是否接受此 SDK 版本发出的逗号分隔 ARES 语言列表（Agora 文档说明了该格式；SDK 只写入单个标签，因此由应用补全请求），以及 ARES 对带口音的初学者的识别效果。
- 每个教练模型是否能可靠地调用 `speak`、保持英语回复中不含练习语言词语，并在收到工具结果后结束本轮。
- 语音顺序：Agora 的 `APPEND` 是否会像文档措辞所暗示的那样，等待模型在工具调用之后的文本。
- Agora 是否会为 `speak` 播报发出转写事件（浏览器的后备机制两种情况都能处理）。
- 通过 Agora 时 OpenAI 默认模型是否接受 `reasoning_effort: none`，以及 Gemini 和 Anthropic 风格下的工具调用（Agora 的提供商页面没有提及工具）。
- 打断与抢话（barge-in）。
- 在真实 Agora 环境中切换课程时，同一频道内的 Agent 重启。
- 在真实浏览器会话中，麦克风权限被拒绝、连接失败以及停止/重启时的清理（内联的启动失败状态除外）。
- Docker（未运行 `verify:docker`）。

### 内容审核

所有课程内容、罗马化拼写和错误示例均由机器生成，未经母语者审核。[docs/curriculum-sources.md](docs/curriculum-sources.md) 列出了框架验证的限制，以及标记为需母语者审核的事项。该文件中的框架参考分别标注为已验证或未验证；如果该文件另有说明，请勿将其视为已验证内容。

### 实时演练

[docs/demo-walkthrough.md](docs/demo-walkthrough.md) 是运行实时检查的脚本，其中的空白字段用于记录观察结果。

<a id="limitations"></a>

## 限制

- 反馈基于识别出的文本。不评估发音、口音和流利度，也不分配熟练度等级。
- 卡片标记来自模型自身的转写。匹配可以处理列出的拼写变体、不带重音的拉丁字母和希腊语、相近匹配以及罗马化读音，但其他变体以及分散在两次发言中的表达会被遗漏（参见 [docs/curriculum-sources.md](docs/curriculum-sources.md)）。
- 每种语言仅包含一个初级级别，共四节课。
- 十分钟时限由浏览器执行，而非服务端上限。
- 示例令牌、邀请和停止路由不是生产环境的登录或滥用防护措施。
- 总结模型、TTS 和教练模型均为第三方服务；其数据处理不属于本源代码的范围。
- Agora 为每个 Agent 只运行一个 TTS 语音，且其 `speak` 接口没有语言或语音选项，因此英语和练习语言由同一个 Gemini TTS 语音说出。每句 `speak` 语句都作为只包含该语言的单独请求送达 TTS，由 Gemini TTS 根据文本检测语言；不存在逐句的语言参数。
- `speak` 工具需要公开 URL，因此本地开发需要使用隧道。
- 已说出的语句和正在运行的 Agent 的 ID 保存在服务端内存中。在多实例部署中，路由会通过 Agora 的 list 接口找到 Agent，但转写的后备机制可能会遗漏由其他实例记录的语句。
- 语音采用 Gemini TTS，取代了早期的 MiniMax 语音；不存在按语言配置的语音 ID。
- 可选的服务端存储（`PROGRESS_STORE=memory`、实验性的进度工具）同样位于单个服务器进程中。

<a id="faq-and-limitations"></a>

## 常见问题

### 我应该说什么？

请遵循教练给出的第一条提示。例如，在课程 "Greet someone and give your name"（打招呼并说出自己的名字）中，向你身边的人打招呼，并使用卡片上的表达说出你的名字。

### 哪些内容是模拟的？

角色扮演是虚构的。不会下订单、预订或执行其他操作。只有少量进度信息会保存在当前浏览器中。反馈仅基于识别出的文本；不提供发音评分，也不提供等级评定。

### 为什么无法开始语音会话？

请检查浏览器麦克风权限、所选输入设备、Agora App ID 和 App Certificate、项目的 Conversational AI 访问权限、`NEXT_GEMINI_API_KEY`、`NEXT_PUBLIC_BASE_URL`（一个能访问到本应用的公开 URL），以及在设置了 `NEXT_LLM_PROVIDER` 时该提供商的密钥。在浏览器中请使用 localhost 或 HTTPS。运行 `pnpm run doctor` 进行本地配置检查，然后根据页面的错误提示重试。

<a id="faq"></a>

### 我能保存一份对话副本吗？

可以。在页头打开 Inspector，选择 **Export session evidence**，即可将当前或最近一次通话下载为 JSON。请在开始另一次通话或刷新页面之前导出。

<a id="customize"></a>

### 如何改造这个演示？

编辑 `lib/curriculum/skeleton.ts` 中的共享课程大纲、`lib/curriculum/` 中的语言包、`lib/agent-config.ts` 中的教练指令，或 `lib/runtime-profile.ts` 中的模型、语音和提供商默认值。`speak` 工具的契约位于 `lib/speak-tool.ts`。若要添加工具或检索功能，请参阅 [RAG](https://docs.agora.io/en/ai/build/custom-model-integration/custom-llm)、[工具调用](https://docs.agora.io/en/ai/build/tools/custom-tools) 或 [MCP](https://docs.agora.io/en/ai/build/tools/mcp-tools)；[Agent 设置](app/api/invite-agent/route.ts) 中已经启用了工具。

<a id="recipe-provenance"></a>

## 来源说明

- **早期版本：** 在 0.1.5 及之前的版本中，本 recipe 是一个西班牙语、法语和德语教练，基于级联的 Deepgram、OpenAI 和 MiniMax 流水线，每种语言包含九个短语。
- **链路参考：** 基于 Gemini Live 的语音到语音版本在从英语切换时，目标语言词语的发音较差，因此改为这条带 speak 工具的级联链路。级联链路遵循已安装的 `agora-agents` 2.14 SDK 类型定义、Agora 的 [speak 接口](https://docs.agora.io/en/api-reference/api-ref/conversational-ai/speak)、[ARES](https://docs.agora.io/en/ai/models/asr/ares)、[Gemini TTS](https://docs.agora.io/en/ai/models/tts/gemini) 和各 LLM 提供商页面，以及早期 recipe 中对 ARES 语言的处理方式。
- **从早期版本保留的内容：** RTC/RTM 生命周期、令牌处理及令牌有效期的变通方案、打断处理、清理、十分钟时限、Inspector、Build、FAQ、采用的 UI 源代码及其署名，以及 Docker。

## 许可与署名

基于 [MIT License](LICENSE) 授权。请保留[第三方声明](THIRD_PARTY_NOTICES.md)。

## 更多

- **[Recipes](https://recipes.agora.io/)：** 探索更多 Agora 演示和集成。
- **[Docs](https://docs.agora.io/en/ai)：** 学习构建和扩展语音 Agent。
- **[Console](https://console.agora.io/)：** 创建项目，管理凭据和用量。

实时字幕保留在教练下方；点击小型 Transcript 按钮查看完整记录。卡片同时显示原文、读音辅助和含义。希腊语卡片提供近似英语发音提示，大写表示重音；这不是国际音标，尚未经母语者审核。


页面路由：`/`（设置）、`/practice`（练习）和 `/recap`（总结）共享会话布局。没有当前会话时，直接打开练习或总结会返回设置页，不会开启麦克风。离开正在进行的练习会通过现有停止流程结束会话；停止失败时保留练习。总结仅保留在当前标签页内，刷新后不保留。练习卡片恢复彩色高亮、逐词高亮和完成标记，同时保持发音提示可见。


语言选择顺序由 `lib/lessons.ts` 中的 `DISPLAY_LANGUAGE_IDS` 控制：西班牙语、法语、希腊语、葡萄牙语、日语、韩语、普通话、印地语。德语仍保留在完整课程注册表中。普通话新增四节简体中文和带声调汉语拼音的初级课程，尚未经过母语者及实时语音验收。

所有语言的姓名卡片都显示用户输入的姓名（不自动音译）；韩语使用正式姓名句式以避免猜测外文姓名的词尾。


首页将横向学习路径与当前课程合并为一个面板。可使用左右箭头或编号节点切换课程。已获得三颗星的课程显示完成标记，连续完成的路径以实线连接到下一课。提前浏览时，后续路径保持虚线并用黄色虚线突出显示；浏览不会改变保存的进度。六张词汇卡片均匀填充面板。


姓名个性化在设置卡片、练习卡片、语法例句、学习者对话和教练目标短语中使用相同的课程数据。教练角色的姓名和明确标注的错误示例仍为虚构内容。输入的姓名仅保存在当前网站来源的浏览器存储中。首页面板使用独立绘制层，避免动画背景裁切文字。
