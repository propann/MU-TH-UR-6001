import {readFile} from 'node:fs/promises';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {noteToMidi,valueToMidi} from '../node_modules/superdough/util.mjs';
// Analyse locale, sans mutation. DFT ciblée à 65 et 131 Hz et leurs harmoniques.
const file=join(homedir(),'.superia','sonic-lab','samples','SYNTHS','Piano_1.wav');
const raw=await readFile(file);
if(raw.toString('ascii',0,4)!=='RIFF'||raw.toString('ascii',8,12)!=='WAVE')throw Error('WAV invalide');
let fmt,data;
for(let i=12;i+8<=raw.length;){const n=raw.readUInt32LE(i+4),end=i+8+n;if(end>raw.length)throw Error('Chunk incomplet');const k=raw.toString('ascii',i,i+4);if(k==='fmt ')fmt=raw.subarray(i+8,end);if(k==='data')data=raw.subarray(i+8,end);i=end+(n%2);}
if(!fmt||fmt.length<16||!data||fmt.readUInt16LE(0)!==1||fmt.readUInt16LE(2)!==1||fmt.readUInt16LE(14)!==16)throw Error('PCM mono 16 bits requis');
const rate=fmt.readUInt32LE(4);
function energy(start,duration,f){
 const n=Math.min(Math.floor(duration*rate),Math.floor(data.length/2)-Math.floor(start*rate));if(n<100)throw Error('Fenêtre trop courte');
 let re=0,im=0,sum=0;
 for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/(n-1)),x=w*data.readInt16LE(2*(Math.floor(start*rate)+i))/32768;re+=x*Math.cos(2*Math.PI*f*i/rate);im+=x*Math.sin(2*Math.PI*f*i/rate);sum+=w;}
 return 2*Math.hypot(re,im)/sum;
}
console.log('Convention SuperDough', {c2:noteToMidi('c2'),c3:noteToMidi('c3'),c4:noteToMidi('c4'),freq65:valueToMidi({freq:65.406391},36),freq131:valueToMidi({freq:130.812782},36),a4:noteToMidi('a4')});
for(const start of [.1,.8,1.5]){
 const rows=Array.from({length:8},(_,i)=>{const f=65.406391*(i+1);let best={hz:f,amplitude:0};for(let delta=-2;delta<=2;delta+=.25){const hz=f+delta,a=energy(start,.7,hz);if(a>best.amplitude)best={hz,amplitude:a};}return {harmonic:i+1,hz:best.hz.toFixed(2),dB:(20*Math.log10(Math.max(1e-12,best.amplitude))).toFixed(1)};});
 console.log('Fenêtre',start);console.table(rows);
}
