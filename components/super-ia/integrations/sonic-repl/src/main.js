import '@strudel/repl';
import './style.css';
// Mode embed : ?embed=1 dans l'iframe du plugin Obsidian (layout compact via body.embed).
if (new URLSearchParams(location.search).has('embed')) document.body.classList.add('embed');
const DEFAULT='setcps(110/240)\n\nstack(\n  note("c2 ~ c2 eb2").s("triangle").gain(.25),\n  note("<c4 eb4 g4 bb4>*4").s("sine").gain(.15)\n)._punchcard({cycles:4,labels:1})';
const root=document.querySelector('#editor'),status=document.querySelector('#status');
const repl=document.createElement('strudel-editor');
repl.setAttribute('code',DEFAULT);
root.append(repl);
const valid=code=>typeof code==='string'&&code.trim()&&code.length<=12000&&!code.includes('\0');
function read(){
  const code=repl.editor?.code;
  if(typeof code!=='string')throw Error('Éditeur pas encore disponible.');
  return code;
}
function stop(){
  if(typeof repl.editor?.stop!=='function')throw Error('Transport indisponible.');
  repl.editor.stop();
}
function replace(code){
  if(!valid(code))throw Error('Code invalide.');
  stop();
  if(typeof repl.editor?.setCode!=='function')throw Error('Éditeur indisponible.');
  repl.editor.setCode(code);
  status.textContent='Code chargé · lecture manuelle.';
}
function action(fn){return async()=>{try{await fn();}catch(e){status.textContent=e.message;}};}
document.querySelector('#reset').onclick=()=>{if(confirm('Arrêter et réinitialiser ? Le code non exporté sera perdu.'))location.reload();};
document.querySelector('#stop').onclick=action(()=>{stop();status.textContent='Lecture arrêtée.';});
document.querySelector('#play').onclick=action(async()=>{if(typeof repl.editor?.evaluate!=='function')throw Error('Transport indisponible.');await repl.editor.evaluate();status.textContent='Évaluation demandée au moteur.';});
document.querySelector('#import').onclick=()=>document.querySelector('#file').click();
document.querySelector('#file').onchange=async e=>{
  try{const f=e.target.files[0];if(!f)return;if(f.size>48000)throw Error('Fichier trop volumineux.');
    const code=await f.text();if(confirm('Remplacer le code actuel ?'))replace(code);
  }catch(e){status.textContent=e.message;}finally{e.target.value='';}
};
document.querySelector('#export').onclick=action(()=>{
  const url=URL.createObjectURL(new Blob([read()],{type:'text/plain'}));
  const a=document.createElement('a');a.href=url;a.download='composition.strudel';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
const visuals={punchcard:'._punchcard({cycles:4,labels:1})',pianoroll:'._pianoroll({cycles:4})',scope:'._scope()',spectrum:'._spectrum()',pitchwheel:'._pitchwheel()'};
for(const button of document.querySelectorAll('[data-visual]'))button.onclick=action(async()=>{
  const code=visuals[button.dataset.visual];if(!code)return;
  // Copie uniquement : une composition peut contenir plusieurs expressions.
  // Ne jamais modifier arbitrairement sa syntaxe ou déclencher une évaluation.
  await navigator.clipboard.writeText(code);
  status.textContent='Visualisation copiée : ajoutez-la à un pattern, puis jouez.';
});
status.textContent='REPL local · lecture uniquement sur action utilisateur.';
window.addEventListener('pagehide',()=>{try{stop();}catch{}});
// Pilotage depuis le plugin Obsidian (iframe sandbox) : on n'accepte que les
// messages venant exactement de notre propre origine. Jamais d'évaluation
// automatique : la lecture reste un clic local sur ▶ PLAY.
window.addEventListener('message',event=>{
  if(event.origin!==location.origin)return;
  const data=event?.data;
  if(!data||typeof data!=='object')return;
  if(data.type==='sonic:code'){try{replace(String(data.code??''));}catch(e){status.textContent=e.message;}}
  else if(data.type==='sonic:stop'){action(()=>{stop();status.textContent='Lecture arrêtée.';})();}
});
