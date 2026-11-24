import '@strudel/repl';
import './style.css';
const DEFAULT='setcps(110/240)\n\nstack(\n  note("c2 ~ c2 eb2").s("triangle").gain(.25),\n  note("<c4 eb4 g4 bb4>*4").s("sine").gain(.15)\n)._pianoroll()';
const root=document.querySelector('#editor'),status=document.querySelector('#status');
let repl;
async function mount(code){
  if(typeof code!=='string'||!code.trim()||code.length>12000)throw Error('Code invalide.');
  await customElements.whenDefined('strudel-editor');
  if(repl)throw Error('Réinitialisez le moteur avant de remplacer une composition.');
  repl=document.createElement('strudel-editor');
  repl.setAttribute('code',code);
  // Aucun HTML interprété : le code reste du texte.
  repl.append(document.createComment(code.replaceAll('--','—')));
  root.replaceChildren(repl);
  status.textContent='Éditeur chargé · lecture manuelle dans le REPL.';
}
document.querySelector('#reset').onclick=()=>location.reload();
document.querySelector('#import').onclick=()=>document.querySelector('#file').click();
document.querySelector('#file').onchange=async e=>{
  try{const f=e.target.files[0];if(!f)return;if(f.size>48000)throw Error('Fichier trop volumineux.');
    const code=await f.text();if(!code.trim()||code.length>12000)throw Error('Code invalide.');
    // Le remplacement ne joue jamais le nouveau code automatiquement.
    if(!repl||typeof repl.setAttribute!=='function')throw Error('REPL indisponible.');
    repl.setAttribute('code',code);
    status.textContent='Code importé · relisez avant lecture.';
  }catch(e){status.textContent=e.message;}finally{document.querySelector('#file').value='';}
};
document.querySelector('#export').onclick=()=>{
  const code=repl?.editor?.getCode?.()??repl?.editor?.code;
  if(typeof code!=='string'){status.textContent='Lecture du code non disponible dans cette version du REPL.';return;}
  const url=URL.createObjectURL(new Blob([code],{type:'text/plain'}));
  const a=document.createElement('a');a.href=url;a.download='composition.strudel';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
mount(DEFAULT).catch(e=>status.textContent=e.message);
