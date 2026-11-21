/** Décode les événements NDJSON indépendamment des frontières réseau. */
export async function* readOllamaEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<any> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let completed = false;
  try {
    while (true) {
      const part = await reader.read();
      buffer += decoder.decode(part.value ?? new Uint8Array(), { stream: !part.done });
      let boundary: number;
      while ((boundary = buffer.indexOf("\n")) >= 0) {
        const line = buffer.slice(0, boundary).trim();
        buffer = buffer.slice(boundary + 1);
        if (line) {
          const event = JSON.parse(line);
          if (event.error) throw new Error(String(event.error));
          completed ||= event.done === true;
          yield event;
        }
      }
      if (part.done) break;
    }
    if (buffer.trim()) {
      const event = JSON.parse(buffer);
      if (event.error) throw new Error(String(event.error));
      completed ||= event.done === true;
      yield event;
    }
    if (!completed) throw new Error("Flux Ollama interrompu avant la fin de la réponse.");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

/** Accumule le tour pour Ollama ; seule l'activité et la réponse sont relayées. */
export async function collectOllamaReply(response: any, emit?: (event: any) => void): Promise<{payload: any; streaming: boolean}> {
  if (!String(response.headers?.get('content-type') || '').includes('ndjson')) {
    const payload = await response.json();
    if (payload?.error) throw new Error(String(payload.error));
    return {payload, streaming: false};
  }
  if (!response.body) throw new Error('Flux Ollama absent.');
  const message: any = {role: 'assistant', content: '', thinking: '', tool_calls: []};
  let metadata: any = {}, phase = '';
  for await (const event of readOllamaEvents(response.body)) {
    const part = event.message || {};
    if (typeof part.thinking === 'string' && part.thinking) {
      message.thinking += part.thinking;
      if (phase !== 'thinking') {phase = 'thinking';emit?.({type: 'thinking', message: 'Le modèle réfléchit…'});}
    }
    if (typeof part.content === 'string' && part.content) {
      message.content += part.content;
      if (phase !== 'writing') {phase = 'writing';emit?.({type: 'status', phase: 'writing', message: 'Le modèle rédige la réponse…'});}
      emit?.({type: 'delta', text: part.content});
    }
    if (Array.isArray(part.tool_calls)) message.tool_calls.push(...part.tool_calls);
    const {message: ignored, ...rest} = event;
    metadata = {...metadata, ...rest};
  }
  // Le champ thinking reste dans la requête courante pour les tours d'outils,
  // jamais dans les événements clients ni dans la base des conversations.
  return {payload: {...metadata, message}, streaming: true};
}
