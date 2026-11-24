// Inventaire local uniquement : aucune installation, aucun prompt, aucun appel payant.
import { execFileSync } from 'node:child_process';
import { totalmem, freemem, cpus, platform } from 'node:os';
function command(bin,args) {
  try { return {ok:true,output:execFileSync(bin,args,{encoding:'utf8',timeout:5000,maxBuffer:128*1024}).trim()}; }
  catch { return {ok:false,output:'Indisponible'}; }
}
async function read(path) {
  try {
    const r=await fetch('http://127.0.0.1:11434'+path,{redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!r.ok)throw Error('HTTP '+r.status);
    const data=await r.json();
    return {ok:true,models:(Array.isArray(data.models)?data.models:[]).map(m=>({name:m.name||m.model,digest:m.digest,size:m.size,size_vram:m.size_vram,context_length:m.context_length,details:m.details}))};
  }catch{return {ok:false,models:[]};}
}
const report={date:new Date().toISOString(),platform:platform(),cpu:cpus()[0]?.model,ramBytes:totalmem(),availableRamBytes:freemem(),gpu:command('nvidia-smi',['--query-gpu=name,memory.total,memory.free','--format=csv,noheader']),installed:await read('/api/tags'),resident:await read('/api/ps')};
console.log(JSON.stringify(report,null,2));
if(!report.installed.ok)process.exitCode=1;
