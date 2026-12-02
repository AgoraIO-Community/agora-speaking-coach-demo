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

// Mocked checks run without a provider key, so a missing Gemini key is a warning,
// not a failure. A live practice session and the written recap need it.
if (!/^NEXT_GEMINI_API_KEY=.+$/m.test(envContents) && !process.env.NEXT_GEMINI_API_KEY) {
  console.warn('Warning: NEXT_GEMINI_API_KEY is not set in .env.local. Mocked checks still run, but starting practice will fail until you add a Google AI Studio key for Gemini Live.');
}

console.log('Doctor checks passed');
