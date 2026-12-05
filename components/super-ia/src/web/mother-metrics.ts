/** Bounded process-local telemetry: no prompts, answers, paths or private content. */
export class MotherMetrics {
 private rows:Record<string,string|number|boolean|null>[]=[];
 constructor(private readonly capacity=100){}
 record(model:string,stats:Record<string,unknown>,truncated=false){
  const row:Record<string,string|number|boolean|null>={at:new Date().toISOString(),model:model.slice(0,180),node:typeof stats.node==="string"?stats.node:"local",profile:["quick","identity","normal"].includes(String(stats.profile))?String(stats.profile):"normal",automatic:stats.automatic===true,truncated,ragUnavailable:!!stats.ragWarning};
  for(const key of ["nodeMs","contextMs","loadMs","promptMs","evalMs","toolMs","firstTextMs","totalMs","tokensPerSecond","toolTurns","toolsAvailable"]){
   const value=stats[key];row[key]=typeof value==="number"&&Number.isFinite(value)&&value>=0?value:null;
  }
  this.rows.push(row);if(this.rows.length>this.capacity)this.rows.shift();
 }
 snapshot(){
  const groups=new Map<string,typeof this.rows>();
  for(const row of this.rows){
   const key=JSON.stringify([row.node,row.model,row.profile]);
   const list=groups.get(key)||[];list.push(row);groups.set(key,list);
  }
  const numbers=(rows:typeof this.rows,key:string)=>rows.map(r=>r[key]).filter((n):n is number=>typeof n==="number"&&Number.isFinite(n)).sort((a,b)=>a-b);
  const median=(values:number[])=>values.length?(values[Math.floor((values.length-1)/2)]+values[Math.ceil((values.length-1)/2)])/2:null;
  const summary=[...groups.values()].map(rows=>({
   node:rows[0].node,model:rows[0].model,profile:rows[0].profile,count:rows.length,
   medianTotalMs:median(numbers(rows,"totalMs")),
   medianFirstTextMs:median(numbers(rows,"firstTextMs")),
   medianTokensPerSecond:median(numbers(rows,"tokensPerSecond")),
   truncated:rows.filter(r=>r.truncated).length,ragUnavailable:rows.filter(r=>r.ragUnavailable).length
  }));
  return {scope:"since-start",capacity:this.capacity,samples:this.rows.slice().reverse().map(r=>({...r})),summary};
 }
}
