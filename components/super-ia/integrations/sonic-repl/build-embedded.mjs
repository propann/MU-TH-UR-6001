import {build} from 'vite';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const out=resolve('dist');
await build({build:{outDir:out,assetsInlineLimit:100000000,cssCodeSplit:false,modulePreload:false,rollupOptions:{output:{inlineDynamicImports:true}}}});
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
