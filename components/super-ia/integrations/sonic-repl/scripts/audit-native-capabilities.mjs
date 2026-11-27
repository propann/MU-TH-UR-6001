// Inventaire des exports et méthodes réellement installés, sans exécuter de partitions.
import {Console} from 'node:console';
// Avant le chargement des bibliothèques : stdout réservé au document JSON.
const emitJSON=process.stdout.write.bind(process.stdout);
globalThis.console=new Console({stdout:process.stderr,stderr:process.stderr});
const core=await import('@strudel/core');
const mini=await import('@strudel/mini');
const tonal=await import('@strudel/tonal');
import {motherRoots,motherMethods} from '../src/compat.js';
import {readFile} from 'node:fs/promises';
const modules={core,mini,tonal};
await core.evalScope(core,mini,tonal);
const exportsByModule=Object.fromEntries(Object.entries(modules).map(([name,mod])=>[name,Object.keys(mod).sort()]));
const functions=new Set();
for(const mod of Object.values(modules))for(const [key,val] of Object.entries(mod))if(typeof val==='function')functions.add(key);
const pattern=mini.mini('0 1');
const methods=new Set();
for(let proto=Object.getPrototypeOf(pattern);proto&&proto!==Object.prototype;proto=Object.getPrototypeOf(proto)){
 for(const [name,descriptor] of Object.entries(Object.getOwnPropertyDescriptors(proto)))if(name!=='constructor'&&typeof descriptor.value==='function')methods.add(name);
}
const pkg=JSON.parse(await readFile(new URL('../package-lock.json',import.meta.url),'utf8'));
const packages=Object.fromEntries(Object.entries(pkg.packages).filter(([k])=>/^node_modules\/@strudel\/[^/]+$/.test(k)).map(([k,v])=>[k.replace('node_modules/',''),v.version]));
const result={format:'sonic-native-capabilities-v1',lockedVersions:packages,exportsByModule,patternMethods:[...methods].sort(),mother:{roots:motherRoots.map(name=>({name,exported:functions.has(name),patternMethod:methods.has(name)})),methods:motherMethods.map(name=>({name,available:methods.has(name)}))},outsideMother:[...methods].filter(x=>!motherMethods.includes(x)).sort(),limitations:['Présence de méthode ne prouve pas sa sémantique ou sa sécurité.','Inventaire Node core/mini/tonal uniquement ; webaudio et initialisation navigateur non chargés.','Versions du lockfile, pas vérification des fichiers node_modules.']};
emitJSON(JSON.stringify(result,null,2)+'\n');
