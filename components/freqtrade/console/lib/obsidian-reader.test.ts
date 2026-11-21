import { test, expect } from 'bun:test';
import { readObsidian } from './obsidian-reader';
test('DTO Obsidian : dry-run strict, champs filtrés, valeurs absentes et historique borné', async()=>{
 const paths:string[]=[];
 const get=async(path:string)=>{paths.push(path);if(path==='/show_config')return {dry_run:true,strategy:'Test',api_server:{password:'do-not-export'}};if(path==='/status')return [];if(path.startsWith('/trades?'))return {total_trades:1,trades:[{trade_id:1,pair:'BTC/USDC',secret:'excluded',orders:[{order_id:'1',password:'excluded'}]}]};throw new Error('offline');};
 const result=await readObsidian('overview',new URLSearchParams(),get);
 expect(result.degraded).toBe(true);expect(result.data.balance).toBeNull();expect(result.data.exposure).toBe(0);expect(JSON.stringify(result)).not.toContain('do-not-export');
 const history=await readObsidian('history',new URLSearchParams({offset:'50'}),get);expect(paths.at(-1)).toBe('/trades?limit=50&offset=50&order_by_id=true');expect(JSON.stringify(history)).not.toContain('excluded');
 await expect(readObsidian('history',new URLSearchParams({offset:'-1'}),get)).rejects.toThrow();
 await expect(readObsidian('candles',new URLSearchParams({pair:'http://evil',timeframe:'5m'}),get)).rejects.toThrow();
 await expect(readObsidian('stop',new URLSearchParams(),get)).rejects.toThrow();
});
test('DTO Obsidian : aucun accès aux comptes si le mode simulé est inconnu ou réel',async()=>{
 for(const dry_run of [false,undefined,'true']){let count=0;await expect(readObsidian('overview',new URLSearchParams(),async()=>{count++;return {dry_run};})).rejects.toThrow();expect(count).toBe(1);}
});
test('chandeliers : projection fixe, pas de colonnes arbitraires ni de calcul déclenché',async()=>{
 const result=await readObsidian('candles',new URLSearchParams({pair:'BTC/USDC:USDC',timeframe:'5m'}),async(path)=>path==='/show_config'?{dry_run:true}:{columns:['date','open','close','secret'],data:[['2026-11-21',10,11,'excluded']]});
 expect(result.data.candles[0].open).toBe(10);expect(result.data.candles[0].high).toBeNull();expect(JSON.stringify(result)).not.toContain('excluded');
});
