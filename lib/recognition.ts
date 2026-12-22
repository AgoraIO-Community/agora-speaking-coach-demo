// Server-only: ARES recognition languages on the Agora v3 session start request.
//
// Agora documents that ARES takes several candidate languages as ONE
// comma-separated `asr.language`, for example "en-US,el-GR"
// (https://docs.agora.io/en/ai/models/asr/ares). agora-agents 3.0 has no
// `language` option on AresSTT and validates `turnDetection.language` as a
// single tag from a list that does not include every practice locale. So the
// start request is completed here: only a POST to `.../sessions/ephemeral` (or a
// saved-agent `.../sessions` start) whose `agent.pipeline.asr.vendor` is `ares`
// is changed; every other request passes through untouched. Replace this with
// the SDK option when the SDK accepts a list.

/** A fetch for AgoraClient that writes the ARES candidate languages. Resolves globalThis.fetch per call. */
export function withRecognitionLanguages(languages: readonly string[]): typeof fetch {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (init?.method?.toUpperCase() === 'POST' && typeof init.body === 'string' && /\/sessions(\/ephemeral)?$/.test(new URL(url).pathname)) {
      const body = JSON.parse(init.body) as { agent?: { pipeline?: { asr?: { vendor?: string; language?: string } } } };
      const asr = body.agent?.pipeline?.asr;
      if (asr?.vendor === 'ares') {
        asr.language = languages.join(',');
        return globalThis.fetch(input, { ...init, body: JSON.stringify(body) });
      }
    }
    return globalThis.fetch(input, init);
  };
}
