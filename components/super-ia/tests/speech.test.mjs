import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { PiperSpeech, speechText } from '../dist/web/speech.js';

test('préparation du texte : pas de commande shell, blocs de code et URL omis, volume borné', () => {
  assert.equal(speechText('Bonjour ```secret``` https://example.test/a'), 'Bonjour  [bloc de code omis]');
  assert.equal(speechText('a'.repeat(3000)).length, 2000);
  assert.throws(() => speechText(''), /Texte/);
  assert.throws(() => speechText('a'.repeat(4001)), /Texte/);
});

test('Piper absent : état explicite et aucune tentative de synthèse', async () => {
  const engine = new PiperSpeech('/chemin-inexistant-superia');
  assert.equal((await engine.status()).available, false);
  await assert.rejects(engine.synthesize('Bonjour'), /installé/);
});

async function fixture(code, timeoutMs = 1000) {
  const root = await mkdtemp(join(tmpdir(),'piper-test-'));
  const worker = join(root, 'worker.py'), model = join(root,'voice.onnx');
  await writeFile(worker, code); await writeFile(model,'test'); await writeFile(model+'.json','{}');
  const engine = new PiperSpeech(root, { python: "/usr/bin/python3", worker, model, timeoutMs });
  return { engine, root, async close() { await rm(root,{recursive:true,force:true}); } };
}

test('synthèse bornée : texte sur stdin uniquement et audio WAV en mémoire', async () => {
  const f = await fixture(`import sys,json
p=json.load(sys.stdin)
assert 'Bonjour' in p['text']
assert not any('Bonjour' in arg for arg in sys.argv)
sys.stdout.buffer.write(b'RIFF'+bytes(4)+b'WAVE'+bytes(36))
`);
  try {
    assert.equal((await f.engine.status()).available, true);
    const result = await f.engine.synthesize('Bonjour $(aucune commande)',0.9);
    assert.equal(result.mimeType,'audio/wav');
    assert.equal(Buffer.from(result.audio,'base64').toString('ascii',0,4),'RIFF');
    await assert.rejects(f.engine.synthesize('Bonjour',3),/Débit/);
  } finally { await f.close(); }
});

test('erreur du moteur et audio invalide ne divulguent aucun texte privé', async () => {
  const f = await fixture(`import sys
sys.stdin.read()
sys.stderr.write('NOTE PRIVÉE')
sys.stdout.write('invalide')
`);
  try { await assert.rejects(f.engine.synthesize('Bonjour'), /WAV invalide/); }
  finally { await f.close(); }
});

test('délai et concurrence : une seule synthèse, puis arrêt du processus lent', async () => {
  const f = await fixture('import time; time.sleep(10)',100);
  try {
    const pending = f.engine.synthesize('Bonjour');
    await assert.rejects(f.engine.synthesize('Autre message'),/déjà en cours/);
    await assert.rejects(pending,/Délai/);
  } finally { await f.close(); }
});

test('inventaire Piper : sélection limitée aux modèles complets, aucun chemin fourni par le client',async()=>{
 const f=await fixture(`import sys
sys.stdin.read()
assert sys.argv[1].endswith('/second.onnx')
sys.stdout.buffer.write(b'RIFF'+bytes(4)+b'WAVE'+bytes(36))
`);
 try{
  const status=await f.engine.status();assert.deepEqual(status.voices.map(v=>v.id),['voice']);
  await assert.rejects(f.engine.synthesize('Test',.9,'../../secret'),/inventaire/);
  await writeFile(join(f.root,'second.onnx'),'test');
  await assert.rejects(f.engine.synthesize('Test',.9,'second'),/inventaire/);
  await writeFile(join(f.root,'second.onnx.json'),'{}');
  assert.equal((await f.engine.synthesize('Test',.9,'second')).engine,'piper');
 }finally{await f.close();}
});
