// Adaptation des pistes historiques, uniquement au moment de la lecture.
// Le texte original reste dans l'éditeur et dans le coffre.
export function playbackCode(source){
 const lines=source.split(/\r?\n/);
 if(!lines.some(line=>/^\s*\$:\s*/.test(line)))return source;
 const prelude=[],tracks=[];let current=null;
 for(const line of lines){
  const trimmed=line.trim();
  if(!trimmed||trimmed.startsWith('//'))continue;
  const label=line.match(/^\s*\$:\s*(.*)$/);
  if(label){current=label[1];tracks.push(current);continue;}
  if(current!==null&&trimmed.startsWith('.')){current+='\n'+trimmed;tracks[tracks.length-1]=current;continue;}
  if(current===null&&/^(?:setcps|setcpm)\(\s*[\d.]+(?:\s*\/\s*[\d.]+)?\s*\);?$/.test(trimmed)){prelude.push(trimmed.replace(/;?$/,';'));continue;}
  if(current===null&&/^(?:note|n|s|sound)\(/.test(trimmed)){current=trimmed;tracks.push(current);continue;}
  throw Error('Pistes $: complexes : utiliser stack() explicitement');
 }
 if(!tracks.length||tracks.some(t=>!t.trim()))throw Error('Piste vide');
 return prelude.join('\n')+'\nstack(\n'+tracks.map(t=>t.trim().replace(/;$/,'')).join(',\n')+'\n)';
}
