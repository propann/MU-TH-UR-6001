import {build} from 'vite';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const out=resolve('dist');
// Exact SuperDough 1.0.1 dist entry: use source modules so the sampler can
// resolve local decoded buffers without fetch or CSP changes.
const samplerPatch={name:'azoth-local-buffers',enforce:'pre',transform(code,id){
 if(!id.replaceAll('\\\\','/').endsWith('/superdough/sampler.mjs'))return;
 const needle="  const label = s ? ";
 if(!code.includes(needle))throw Error('SuperDough sampler changed');
 return code.replace(needle,"  if (url.startsWith('azoth:')) { const buffer = globalThis.__azothBuffers?.get(url.slice(6)); if (!buffer) return Promise.reject(new Error('Sample local absent')); return Promise.resolve(buffer); }\n"+needle);
}};
// Remplace uniquement shape, pas les autres effets AudioWorklet.
const shapePatch={name:'sonic-native-shape',enforce:'pre',transform(code,id){
 if(!id.replaceAll('\\\\','/').endsWith('/superdough/superdough.mjs'))return;
 const needle="shape !== undefined && chain.push(getWorklet(ac, 'shape-processor', { shape }));";
 if(code.split(needle).length!==2)throw Error('SuperDough shape changed');
 return "import { createShapeNode } from "+JSON.stringify(resolve('src/shape-node.js'))+";\n"+code.replace(needle,"shape !== undefined && chain.push(createShapeNode(ac, shape));");
}};
await build({base:'/',resolve:{alias:[{find:/^superdough$/,replacement:resolve('node_modules/superdough/index.mjs')}]},plugins:[samplerPatch,shapePatch],build:{outDir:out,emptyOutDir:false,assetsInlineLimit:100000000,cssCodeSplit:false,modulePreload:false,rollupOptions:{output:{inlineDynamicImports:true}}}});
let html=await readFile(resolve(out,'index.html'),'utf8');
for(const match of [...html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g)]){
 const code=await readFile(resolve(out,match[1].replace(/^\//,'')),'utf8');
 html=html.replace(match[0],()=>'<script type="module">'+code.replace(/<\/script/gi,'<\\/script')+'</script>');
}
for(const match of [...html.matchAll(/<link\b[^>]*href="([^"]+\.css)"[^>]*>/g)]){
 const css=await readFile(resolve(out,match[1].replace(/^\//,'')),'utf8');
 html=html.replace(match[0],()=>'<style>'+css.replace(/<\/style/gi,'<\\/style')+'</style>');
}
if(/<(?:script|link)\b[^>]*(?:src|href)=/.test(html))throw Error('Ressources externes restantes');
await writeFile(resolve(out,'sonic-engine.html'),html);
console.log('Moteur embarquable : dist/sonic-engine.html');
