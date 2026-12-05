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

/** Separate inline reasoning tags even when Ollama splits tags across events.
 * Keep an incomplete tag buffered; never emit an unclosed reasoning block.
 */
export class InlineReasoningFilter {
  private pending = '';
  private hidden = false;
  constructor(private readonly preserveOrphanClose=false){}
  thinking = '';
  push(chunk: string, final = false): string {
    this.pending += chunk;
    let visible = '';
    while (this.pending.length) {
      const match = /<\/?think>/i.exec(this.pending);
      if (match) {
        const prefix = this.pending.slice(0, match.index);
        if (this.hidden) this.thinking += prefix;
        else visible += prefix + (this.preserveOrphanClose&&match[0].startsWith('</')?match[0]:'');
        this.hidden = !match[0].startsWith('</');
        this.pending = this.pending.slice(match.index + match[0].length);
        continue;
      }
      let keep = 0;
      if (!final) {
        for (const tag of ['<think>', '</think>']) {
          for (let n = 1; n < tag.length; n++) {
            if (this.pending.toLowerCase().endsWith(tag.slice(0,n))) keep = Math.max(keep,n);
          }
        }
      }
      const text = this.pending.slice(0,this.pending.length-keep);
      this.pending = this.pending.slice(this.pending.length-keep);
      if (this.hidden) this.thinking += text;
      else visible += text;
      break;
    }
    return visible;
  }
}

/** Accumule le tour pour Ollama ; seule l'activité et la réponse sont relayées. */
export async function collectOllamaReply(response: any, emit?: (event: any) => void, preserveOrphanClose=false): Promise<{payload: any; streaming: boolean}> {
  if (!String(response.headers?.get('content-type') || '').includes('ndjson')) {
    const payload = await response.json();
    if (payload?.error) throw new Error(String(payload.error));
    if (typeof payload?.message?.content === 'string') {
      const filter = new InlineReasoningFilter(preserveOrphanClose);
      payload.message.content = filter.push(payload.message.content, true);
      if (filter.thinking) payload.message.thinking = String(payload.message.thinking || '') + filter.thinking;
    }
    return {payload, streaming: false};
  }
  if (!response.body) throw new Error('Flux Ollama absent.');
  const message: any = {role: 'assistant', content: '', thinking: '', tool_calls: []};
  let metadata: any = {}, phase = '';
  const filter = new InlineReasoningFilter(preserveOrphanClose);
  const publish = (text: string) => {
    if (!text) return;
    message.content += text;
    if (phase !== 'writing') {phase = 'writing';emit?.({type: 'status', phase: 'writing', message: 'Le modèle rédige la réponse…'});}
    emit?.({type: 'delta', text});
  };
  for await (const event of readOllamaEvents(response.body)) {
    const part = event.message || {};
    if (typeof part.thinking === 'string' && part.thinking) {
      message.thinking += part.thinking;
      if (phase !== 'thinking') {phase = 'thinking';emit?.({type: 'thinking', message: 'Le modèle réfléchit…'});}
    }
    if (typeof part.content === 'string' && part.content) {
      const before = filter.thinking.length;
      const visible = filter.push(part.content);
      if (filter.thinking.length > before && phase !== 'thinking') {phase = 'thinking';emit?.({type: 'thinking', message: 'Le modèle réfléchit…'});}
      publish(visible);
    }
    if (Array.isArray(part.tool_calls)) message.tool_calls.push(...part.tool_calls);
    const {message: ignored, ...rest} = event;
    metadata = {...metadata, ...rest};
  }
  publish(filter.push('', true));
  message.thinking += filter.thinking;
  // Le champ thinking reste dans la requête courante pour les tours d'outils,
  // jamais dans les événements clients ni dans la base des conversations.
  return {payload: {...metadata, message}, streaming: true};
}
