import test from 'node:test';
import assert from 'node:assert/strict';
import { readOllamaEvents } from '../dist/web/ollama-stream.js';

function stream(text, size = 1) {
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({ start(controller) {
    for (let i = 0; i < bytes.length; i += size) controller.enqueue(bytes.slice(i, i + size));
    controller.close();
  } });
}
async function collect(text, size) {
  const events = [];
  for await (const event of readOllamaEvents(stream(text, size))) events.push(event);
  return events;
}
test('preserves fragmented UTF-8 and the final event without newline', async () => {
  const events = await collect('{"message":{"content":"été 🎵"}}\r\n{"done":true,"done_reason":"length"}');
  assert.equal(events[0].message.content, 'été 🎵');
  assert.equal(events[1].done_reason, 'length');
});
test('surfaces upstream errors even when HTTP succeeded', async () => {
  await assert.rejects(collect('{"error":"mémoire insuffisante"}\n', 20), /mémoire insuffisante/);
});
test('rejects interrupted streams rather than reporting success', async () => {
  await assert.rejects(collect('{"message":{"content":"réponse partielle"}}\n'), /interrompu/);
});
test('rejects malformed final JSON', async () => {
  await assert.rejects(collect('{"done":'), SyntaxError);
});

test('agrégation du raisonnement pour Ollama, événements publics limités à activité et réponse',async()=>{
  const {collectOllamaReply}=await import('../dist/web/ollama-stream.js');
  const events=[];
  const body=stream('{"message":{"thinking":"raisonnement de test"}}\n{"message":{"content":"Bon"}}\n{"message":{"content":"jour été"}}\n{"message":{"tool_calls":[{"function":{"name":"calc","arguments":{"expression":"1+1"}}}]}}\n{"done":true,"eval_count":6}\n');
  const result=await collectOllamaReply(new Response(body,{headers:{'content-type':'application/x-ndjson'}}),event=>events.push(event));
  assert.equal(result.payload.message.content,'Bonjour été');assert.equal(result.payload.message.thinking,'raisonnement de test');
  assert.equal(result.payload.message.tool_calls.length,1);assert.equal(result.payload.eval_count,6);
  assert.equal(events[0].type,'thinking');assert.equal(events.filter(event=>event.type==='delta').map(event=>event.text).join(''),'Bonjour été');
  assert.doesNotMatch(JSON.stringify(events),/raisonnement de test/);
});
