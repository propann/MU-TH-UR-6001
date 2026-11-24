// Format d'échange musical : aucune évaluation du code, aucun accès réseau.
export type MusicalNote={title:string;bpm:number;key:string;code:string;tags:string[]};
export function renderMusicalNote(note:MusicalNote):string{
  if(!note||typeof note.title!=="string"||!note.title.trim()||note.title.length>100||/[\r\n\x00-\x1f]/.test(note.title))throw Error("Titre musical invalide.");
  if(!Number.isFinite(note.bpm)||note.bpm<20||note.bpm>300)throw Error("Tempo invalide.");
  if(typeof note.key!=="string"||note.key.length>80||/[\r\n\x00-\x1f]/.test(note.key))throw Error("Tonalité invalide.");
  if(typeof note.code!=="string"||!note.code.trim()||note.code.length>12000||note.code.includes("\x00")||note.code.includes("```"))throw Error("Code musical invalide.");
  if(!Array.isArray(note.tags)||note.tags.length>12||note.tags.some(t=>typeof t!=="string"||!/^[\p{L}\p{N}_-]{1,40}$/u.test(t)))throw Error("Tags invalides.");
  return ["---","type: composition","status: brouillon","engine: strudel","engineVersion: non-qualifiée","bpm: "+note.bpm,"key: "+JSON.stringify(note.key),"tags: "+JSON.stringify(["music","strudel",...new Set(note.tags)]),"---","","# "+note.title,"","Composition originale proposée par Mother. Code non exécuté et non validé.","","```strudel",note.code.trim(),"```","","## Recette musicale","","- [ ] Relecture du code","- [ ] Lecture locale et arrêt","- [ ] Vérification des samples et licences","- [ ] Validation du résultat sonore",""].join("\n");
}
export function extractMusicalBlocks(markdown:string):string[]{
  if(typeof markdown!=="string"||markdown.length>200000)throw Error("Note trop volumineuse.");
  const blocks:string[]=[];let fence="",lang="",lines:string[]=[];
  for(const line of markdown.split(/\r?\n/)){
    const m=line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if(!fence){if(m){fence=m[1];lang=m[2].trim();lines=[];}continue;}
    if(m&&m[1][0]===fence[0]&&m[1].length>=fence.length&&!m[2].trim()){
      if(lang==="strudel"&&lines.join("\n").trim()){const code=lines.join("\n");if(code.length>12000||blocks.length>=8)throw Error("Limite musicale atteinte.");blocks.push(code);}
      fence="";continue;
    }
    if(lang==="strudel")lines.push(line);
  }
  return blocks;
}
