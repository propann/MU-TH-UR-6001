/** Bounded process-local telemetry: no prompts, answers, paths or private content. */
export class MotherMetrics {
 private rows:Record<string,string|number|boolean|null>[]=[];
 constructor(private readonly capacity=100){}
 record(model:string,stats:Record<string,unknown>,truncated=false){
  const row:Record<string,string|number|boolean|null>={at:new Date().toISOString(),model:model.slice(0,180),node:stats.node==="windows"?"windows":"pop-os",profile:["quick","identity","normal"].includes(String(stats.profile))?String(stats.profile):"normal",automatic:stats.automatic===true,truncated,ragUnavailable:!!stats.ragWarning};
  for(const key of ["nodeMs","contextMs","loadMs","promptMs","evalMs","toolMs","firstTextMs","totalMs","tokensPerSecond","toolTurns","toolsAvailable"]){
   const value=stats[key];row[key]=typeof value==="number"&&Number.isFinite(value)&&value>=0?value:null;
  }
  this.rows.push(row);if(this.rows.length>this.capacity)this.rows.shift();
 }
 snapshot(){return {scope:"since-start",samples:this.rows.slice().reverse().map(r=>({...r}))};}
}
