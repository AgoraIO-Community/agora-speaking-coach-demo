import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const envPath = path.join(projectRoot, '.env.local');
const envExamplePath = path.join(projectRoot, 'env.local.example');

function fail(message) {
  console.error(message);
  process.exit(1);
}

const majorVersion = Number.parseInt(process.versions.node.split('.')[0], 10);
if (Number.isNaN(majorVersion) || majorVersion !== 24) {
  fail(`Node.js 24 is required. Current version: ${process.versions.node}`);
}

if (!process.env.npm_config_user_agent?.includes('pnpm')) {
  fail('Run this repo with pnpm so installs and scripts stay consistent.');
}

if (!fs.existsSync(envExamplePath)) {
  fail('Missing env.local.example. Restore the tracked template before continuing.');
}

if (!fs.existsSync(envPath)) {
  fail('Missing .env.local. Copy env.local.example to .env.local before running the app.');
}

const envContents = fs.readFileSync(envPath, 'utf8');
for (const key of ['NEXT_PUBLIC_AGORA_APP_ID', 'NEXT_AGORA_APP_CERTIFICATE']) {
  const matcher = new RegExp(`^${key}=.+$`, 'm');
  if (!matcher.test(envContents)) {
    fail(`.env.local is missing a value for ${key}`);
  }
}

// Mocked checks run without provider keys, so missing session settings are
// warnings, not failures. A live practice session needs them; values are never printed.
const isSet = (key) => new RegExp(`^${key}=.+$`, 'm').test(envContents) || Boolean(process.env[key]);
if (!isSet('NEXT_GEMINI_API_KEY')) {
  console.warn('Warning: NEXT_GEMINI_API_KEY is not set in .env.local. Mocked checks still run, but the separate recap and optional Gemini coach need this key. Managed coach startup does not.');
}
if (!isSet('NEXT_PUBLIC_BASE_URL')) {
  console.warn("Warning: NEXT_PUBLIC_BASE_URL is not set. Starting practice will fail until you set this app's public URL (for example an ngrok tunnel); Agora calls it for the speak tool.");
}
const providerKeys = { gemini: 'NEXT_GEMINI_API_KEY', openai: 'NEXT_OPENAI_API_KEY', anthropic: 'NEXT_ANTHROPIC_API_KEY', xai: 'NEXT_XAI_API_KEY' };
const provider = (envContents.match(/^NEXT_LLM_PROVIDER=(.+)$/m)?.[1] ?? process.env.NEXT_LLM_PROVIDER ?? 'openai').trim().toLowerCase();
const model = (envContents.match(/^NEXT_LLM_MODEL=(.+)$/m)?.[1] ?? process.env.NEXT_LLM_MODEL ?? 'gpt-4.1-mini').trim();
const managedCoach = provider === 'openai' && model === 'gpt-4.1-mini';
if (!providerKeys[provider]) {
  console.warn(`Warning: NEXT_LLM_PROVIDER "${provider}" is not one of ${Object.keys(providerKeys).join(', ')}.`);
} else if (!managedCoach && !isSet(providerKeys[provider])) {
  console.warn(`Warning: NEXT_LLM_PROVIDER is ${provider}, but ${providerKeys[provider]} is not set.`);
}

console.log('Doctor checks passed');
