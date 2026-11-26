// Analyse passive : branche parallèle, sans modifier le chemin vers les haut-parleurs.
export function createMeter(root){
 const panel=document.createElement('section');panel.className='sonic-meter';
 const label=document.createElement('span');label.textContent='SIGNAL · SILENCE';
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=76;canvas.setAttribute('aria-label','Oscilloscope et spectre audio');
 panel.append(label,canvas);root.prepend(panel);
 const draw=canvas.getContext('2d');let analyser=null,context=null,frame=0,last=0,seen=new WeakSet(),peak=0;
 const native=AudioNode.prototype.connect;
 // Le tap est installé avant la création des synthétiseurs. Les connexions originales sont préservées.
 function connect(destination,...args){
  const result=native.call(this,destination,...args);
  if(destination instanceof AudioDestinationNode&&this.context===context&&this!==analyser&&!seen.has(this)){
   try{native.call(this,analyser,args[0]??0,0);seen.add(this);}catch{}
  }
  return result;
 }
 AudioNode.prototype.connect=connect;
 function attach(ctx){
  if(context===ctx)return;
  context=ctx;analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.75;seen=new WeakSet();
  // Sortie muette pour maintenir le graphe d'analyse actif.
  const mute=ctx.createGain();mute.gain.value=0;native.call(analyser,mute);native.call(mute,ctx.destination);
 }
 function paint(time){
  frame=requestAnimationFrame(paint);if(time-last<40)return;last=time;
  if(!draw)return;
  const w=canvas.width,h=canvas.height;draw.fillStyle='#080e0a';draw.fillRect(0,0,w,h);
  draw.strokeStyle='#263c2b';draw.beginPath();draw.moveTo(0,h/2);draw.lineTo(w*.58,h/2);draw.stroke();
  const wave=new Float32Array(analyser?.fftSize||1024),freq=new Uint8Array(analyser?.frequencyBinCount||512);
  if(analyser&&context.state==='running'){analyser.getFloatTimeDomainData(wave);analyser.getByteFrequencyData(freq);}
  let sum=0;peak=0;draw.strokeStyle='#a7e88b';draw.beginPath();
  for(let i=0;i<wave.length;i++){const v=wave[i];sum+=v*v;peak=Math.max(peak,Math.abs(v));const x=i/(wave.length-1)*w*.58,y=h/2-v*h*.47;i?draw.lineTo(x,y):draw.moveTo(x,y);}draw.stroke();
  for(let i=0;i<32;i++){const a=Math.floor(Math.pow(i/32,2)*freq.length),b=Math.max(a+1,Math.floor(Math.pow((i+1)/32,2)*freq.length));let v=0;for(let k=a;k<b;k++)v=Math.max(v,freq[k]||0);const bh=v/255*(h-8);draw.fillStyle=i>25?'#e2b56e':'#78b96b';draw.fillRect(w*.61+i*w*.38/32,h-bh-3,w*.38/32-2,bh);}
  const db=20*Math.log10(Math.max(1e-6,Math.sqrt(sum/wave.length)));
  label.textContent=peak>.001?'SIGNAL · '+Math.round(db)+' dBFS':'SIGNAL · SILENCE';
  panel.dataset.peak=String(peak);
 }
 frame=requestAnimationFrame(paint);
 return {attach,dispose(){cancelAnimationFrame(frame);if(AudioNode.prototype.connect===connect)AudioNode.prototype.connect=native;analyser?.disconnect();}};
}
