export function sampleBank(id,root){
 if(!/^az_[a-f0-9]{64}$/.test(id))throw Error('Sample invalide');
 if(root===undefined)return ['azoth:'+id];
 if(root!=='c3')throw Error('Fondamentale non qualifiée');
 return {c3:['azoth:'+id]};
}
export function sampleSoundName(id,root){
 sampleBank(id,root);
 return root===undefined?id:id+'_c3';
}
