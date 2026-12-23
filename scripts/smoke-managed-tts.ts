// Explicit opt-in: creates a short billed Agora session in an isolated channel.
// Uses a managed baseline LLM only to isolate TTS; this does NOT validate Luna.
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Agent, AgoraClient, AresSTT, OpenAI } from 'agora-agents';
import { ConvoAITokenBuilder } from 'agora-token';
import { buildManagedTts } from '../lib/tts-providers';
import { withRecognitionLanguages } from '../lib/recognition';

async function main() {
  const provider = process.argv[2];
  if (!process.argv.includes('--live') || (provider !== 'minimax' && provider !== 'cartesia')) throw new Error('Usage: node --env-file=<private-env> --import tsx scripts/smoke-managed-tts.ts minimax|cartesia --live');
  const appId = process.env.NEXT_PUBLIC_AGORA_APP_ID;
  const appCertificate = process.env.NEXT_AGORA_APP_CERTIFICATE;
  if (!appId || !appCertificate) throw new Error('Agora app ID and certificate are required');
  const channel = `tts-test-${randomUUID()}`;
  const token = ConvoAITokenBuilder.buildToken(appId, appCertificate, channel, '123456', 120, 120);
  const client = new AgoraClient({ appId, appCertificate, authToken: token, fetch: withRecognitionLanguages(['en-US', 'el-GR']) });
  const session = new Agent({ client, instructions: 'This is an isolated TTS smoke test.', greeting: 'Hello. This is a short speech test.' }).withStt(new AresSTT()).withLlm(new OpenAI({ model: 'gpt-4o-mini' })).withTts(buildManagedTts(provider)).createSession({ channel, agentUid:'123456', remoteUids:['999999'], token, idleTimeout:30, maxDuration:120 });
  const result: Record<string, unknown> = { provider, sdk: '3.0.0', scope:'managed TTS only; baseline managed gpt-4o-mini, no Luna test', started:false, stopped:false, audioListened:false };
  try {
    result.agentId = await session.start(); result.started=true;
    console.log(`${provider}: session accepted`);
    await new Promise(resolve=>setTimeout(resolve,6000));
    await session.say('Καλημέρα. Γεια σας.'); result.greekSpeakAccepted=true;
    await new Promise(resolve=>setTimeout(resolve,8000));
  } catch (error) {
    const e=error as {statusCode?:number; message?:string};
    result.error={status:e.statusCode,message:(e.message ?? 'Request failed').replaceAll(appId,'<app-id>').replaceAll(appCertificate,'<certificate>').replaceAll(token,'<token>')};
    process.exitCode=1;
  } finally {
    if (session.id) {
      try { await session.stop(); result.stopped=true; } catch { result.stopFailed=true; process.exitCode=1; }
      try { await new Promise(resolve=>setTimeout(resolve,3000)); result.history=await session.history(); } catch (error) { const e=error as {statusCode?:number; message?:string}; result.historyUnavailable={status:e.statusCode,message:(e.message ?? 'Unavailable').replaceAll(appId,'<app-id>').replaceAll(appCertificate,'<certificate>').replaceAll(token,'<token>')}; }
    }
    mkdirSync('docs/managed-tts-evidence',{recursive:true});
    writeFileSync(`docs/managed-tts-evidence/${provider}.json`,JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result,null,2));
  }
}
void main().catch(()=>{ console.error('Smoke test setup failed; check local environment and provider argument.'); process.exitCode=1; });
