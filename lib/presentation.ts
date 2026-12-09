import type { ScenarioPresentation } from '@/types/presentation';
import { DISPLAY_LANGUAGES } from './lessons';
export type { ScenarioPresentation } from '@/types/presentation';

// The language list derives from DISPLAY_LANGUAGES, so adding a pack updates this copy.
const languageNames = DISPLAY_LANGUAGES.map(({ name }) => name);
const languageList = `${languageNames.slice(0, -1).join(', ')} or ${languageNames.at(-1)}`;
export const presentation: ScenarioPresentation = {
  id: '06-speaking-coach',
  name: 'Multilingual Speaking Coach',
  purpose: 'Curriculum-based speaking practice with English guidance',
  summary: `Choose ${languageList}, then a level and a lesson. Your coach teaches toward that lesson’s goal in English, corrects what you actually said and ends with a written recap.`,
  featuresHeading: 'Practice with your coach',
  features: [
    {
      emoji: '💬',
      title: 'Structured lessons with clear objectives',
    },
    {
      emoji: '📖',
      title: 'Native script, reading aids and English meanings',
    },
    {
      emoji: '🌱',
      title: 'Corrections from your real turns & written recap',
    },
  ],
  builtWith: ['Agora Conversational AI', 'Agents SDK', 'Agora ARES', 'managed MiniMax / Cartesia TTS', 'Next.js'],
  startLabel: 'Start practice',
  boundaryShort: 'Voice coaching through Agora speech recognition, a text model and managed MiniMax / Cartesia TTS; feedback comes from transcribed text. No pronunciation scores, no level ratings and no saved progress.',
  outcomes: [
    { id: 'practiced', label: 'I practiced useful expressions' },
    { id: 'clearer', label: 'I understand an expression better' },
    { id: 'needs-work', label: 'I need more help' },
  ],
  "developer": {
    "sourceUrl": "https://github.com/AgoraIO-Community/agora-speaking-coach-demo",
    "runCommand": "pnpm install --frozen-lockfile\npnpm run doctor\npnpm run dev",
    "assistantPrompt": "Help me create and run the Multilingual Speaking Coach using Agora CLI.\n\nCheck that Agora CLI is installed and ready. If installation or an upgrade is needed, ask before proceeding. Guide me through browser login when required.\n\nGet the recipe details:\nagora recipes show agora-speaking-coach-demo --json\n\nRead its implementation guide:\nhttps://raw.githubusercontent.com/AgoraIO-Community/agora-speaking-coach-demo/main/RECIPE.md\n\nReference source:\nhttps://github.com/AgoraIO-Community/agora-speaking-coach-demo\n\nBefore initialization, confirm which Agora project to use. Ask before creating a new Agora project.\n\nInitialize the app in a new or empty directory. Replace <confirmed-project-id> with the actual ID of the project confirmed above before running:\nagora init my-speaking-app --recipe agora-speaking-coach-demo --project <confirmed-project-id> --json\n\nLet the CLI configure the Agora credentials, then add my own Google AI Studio key as NEXT_GEMINI_API_KEY and this app's public URL (for example an ngrok tunnel) as NEXT_PUBLIC_BASE_URL in .env.local. Never print the App Certificate or API keys in chat or expose them in browser code.\n\nFollow the returned nextSteps to install dependencies and start the app. Help diagnose and resolve any errors.\n\nProvide the local URL and guide me through microphone access. Help me test this request:\nChoose Greek, Beginner, \"Order food and a drink politely\", start practice and complete the lesson tasks, then end the session and check the written recap.\n\nReport what was verified and what still needs testing. Follow the capabilities and limits in the implementation guide; do not claim external actions were completed without verification.",
    "docsUrl": "https://docs.agora.io/en/ai/build/build-server-client",
    "sdkUrl": "https://github.com/AgoraIO/agora-agents-ts",
    "consoleUrl": "https://console.agora.io/",
    "cliUrl": "https://github.com/AgoraIO/cli",
    "configurationNote": "Requires NEXT_GEMINI_API_KEY (Google AI Studio; recap only; the default GPT-4.1 mini coach uses Agora-managed credentials without an OpenAI key) and NEXT_PUBLIC_BASE_URL (this app's public URL, which Agora calls for the speak tool) in .env.local on the server, alongside the Agora App ID and App Certificate.",
    "extensionPoints": [
      { "title": "Add a language (one pack + one registry line)", "path": "lib/curriculum/" },
      { "title": "Register languages and lesson lookup", "path": "lib/lessons.ts" },
      { "title": "Change the shared lesson skeleton", "path": "lib/curriculum/skeleton.ts" },
      { "title": "Change the coach’s instructions", "path": "lib/agent-config.ts" },
      { "title": "Choose the coach model provider, TTS model and voice", "path": "lib/runtime-profile.ts" },
      { "title": "Tune the cascading pipeline and turn detection", "path": "app/api/invite-agent/route.ts" },
      { "title": "Change the speak tool contract", "path": "lib/speak-tool.ts" },
      { "title": "Adapt progress tracking and the recap", "path": "lib/progress.ts" },
      { "title": "Adapt the written recap rules", "path": "lib/recap.ts" },
      { "title": "Adapt this scenario’s value and UI content", "path": "lib/presentation.ts" }
    ],
    "createCommand": "npx agora-speaking-coach-demo@latest my-speaking-app\ncd my-speaking-app",
    "testRequest": "Choose Greek, Beginner, \"Order food and a drink politely\", complete the lesson tasks, then end the session and check the written recap."
  }
};

export function getScenarioPresentation(): ScenarioPresentation {
  return presentation;
}
