// Server-only: ARES recognition languages on the Agora start request.
//
// Agora documents that ARES takes several candidate languages as ONE
// comma-separated `asr.language`, for example "en-US,el-GR"
// (https://docs.agora.io/en/ai/models/asr/ares). agora-agents 2.14 has no
// `language` option on AresSTT and always writes the single
// `turnDetection.language` tag there (Agent._resolveAsrConfig), and validates
// that tag against a list that does not include every practice locale. So the
// start request is completed here: only a POST to `.../join` whose `asr.vendor`
// is `ares` is changed; every other request passes through untouched. Replace
// this with the SDK option when the SDK accepts a list.

/** A fetch for AgoraClient that writes the ARES candidate languages. Resolves globalThis.fetch per call. */
export function withRecognitionLanguages(languages: readonly string[]): typeof fetch {
  return async (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (init?.method?.toUpperCase() === 'POST' && typeof init.body === 'string' && new URL(url).pathname.endsWith('/join')) {
      const body = JSON.parse(init.body) as { properties?: { asr?: { vendor?: string; language?: string } } };
      const asr = body.properties?.asr;
      if (asr?.vendor === 'ares') {
        asr.language = languages.join(',');
        return globalThis.fetch(input, { ...init, body: JSON.stringify(body) });
      }
    }
    return globalThis.fetch(input, init);
  };
}
