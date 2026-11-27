// Bus master unique du contexte Strudel ; analyse après gain.
export function createMeter(root,onVolume=()=>{}){
 const panel=document.createElement('section');panel.className='sonic-meter';
 const label=document.createElement('span');label.textContent='SIGNAL · SILENCE';
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=76;canvas.setAttribute('aria-label','Oscilloscope et spectre audio');
 panel.append(label,canvas);root.append(panel);
 const draw=canvas.getContext('2d');let analyser=null,context=null,master=null,frame=0,last=0,peak=0,volume=.65,muted=false,playing=false;
 let wave=new Float32Array(1024),freq=new Uint8Array(512);
 const controls=document.createElement('div');const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='100';slider.value='65';slider.setAttribute('aria-label','Volume master');slider.id='master-volume';const muteButton=document.createElement('button');muteButton.id='master-mute';muteButton.textContent='MUTE';muteButton.setAttribute('aria-pressed','false');const level=document.createElement('span');level.textContent='65%';controls.append(slider,level,muteButton);controls.className='master-controls';document.querySelector('header').append(controls);
 function apply(){if(master){const t=context.currentTime;master.gain.cancelScheduledValues(t);if(!playing||muted||volume===0)master.gain.setValueAtTime(0,t);else master.gain.setTargetAtTime(volume,t,.008);}}
 slider.oninput=()=>{volume=Math.max(0,Math.min(1,Number(slider.value)/100));level.textContent=Math.round(volume*100)+'%';apply();onVolume(volume);};muteButton.onclick=()=>{muted=!muted;muteButton.setAttribute('aria-pressed',String(muted));apply();};
 const native=AudioNode.prototype.connect,nativeDisconnect=AudioNode.prototype.disconnect;
 // Le tap est installé avant la création des synthétiseurs. Les connexions originales sont préservées.
 function connect(destination,...args){
  if(master&&destination===context.destination&&this.context===context&&this!==analyser&&this!==master){native.call(this,master,...args);return destination;}
  return native.call(this,destination,...args);
 }
 function disconnect(destination,...args){
  if(master&&destination===context.destination&&this.context===context&&this!==analyser&&this!==master)return nativeDisconnect.call(this,master,...args);
  return nativeDisconnect.apply(this,arguments);
 }
 AudioNode.prototype.connect=connect;AudioNode.prototype.disconnect=disconnect;
 function attach(ctx){
  if(context===ctx)return;
  if(context)throw Error('Contexte audio déjà associé');
  context=ctx;analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.75;master=ctx.createGain();master.gain.value=0;native.call(master,analyser);native.call(analyser,ctx.destination);apply();
 }
 function paint(time){
  frame=requestAnimationFrame(paint);if(document.hidden||time-last<(playing?40:200))return;last=time;
  if(!draw)return;
  const w=canvas.width,h=canvas.height;draw.clearRect(0,0,w,h);
  draw.strokeStyle='#263c2b';draw.beginPath();draw.moveTo(0,h/2);draw.lineTo(w*.58,h/2);draw.stroke();
  if(wave.length!==analyser?.fftSize&&analyser)wave=new Float32Array(analyser.fftSize);if(freq.length!==analyser?.frequencyBinCount&&analyser)freq=new Uint8Array(analyser.frequencyBinCount);
  if(analyser&&context.state==='running'){analyser.getFloatTimeDomainData(wave);analyser.getByteFrequencyData(freq);}else{wave.fill(0);freq.fill(0);}
  let sum=0;peak=0;draw.strokeStyle='#a7e88b';draw.beginPath();
  for(let i=0;i<wave.length;i++){const v=wave[i];sum+=v*v;peak=Math.max(peak,Math.abs(v));const x=i/(wave.length-1)*w*.58,y=h/2-v*h*.47;i?draw.lineTo(x,y):draw.moveTo(x,y);}draw.stroke();
  for(let i=0;i<32;i++){const a=Math.floor(Math.pow(i/32,2)*freq.length),b=Math.max(a+1,Math.floor(Math.pow((i+1)/32,2)*freq.length));let v=0;for(let k=a;k<b;k++)v=Math.max(v,freq[k]||0);const bh=v/255*(h-8);draw.fillStyle=i>25?'#e2b56e':'#78b96b';draw.fillRect(w*.61+i*w*.38/32,h-bh-3,w*.38/32-2,bh);}
  const db=20*Math.log10(Math.max(1e-6,Math.sqrt(sum/wave.length)));
  const message=peak>.001?'SIGNAL · '+Math.round(db)+' dBFS':'SIGNAL · SILENCE';if(label.textContent!==message)label.textContent=message;
  panel.dataset.peak=String(peak);
 }
 frame=requestAnimationFrame(paint);
 return {attach,getVolume:()=>volume,setVolume(value){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)throw Error('Volume master invalide');slider.value=String(Math.round(value*100));slider.oninput();},setPlaying(value){playing=!!value;apply();},dispose(){cancelAnimationFrame(frame);if(AudioNode.prototype.connect===connect)AudioNode.prototype.connect=native;if(AudioNode.prototype.disconnect===disconnect)AudioNode.prototype.disconnect=nativeDisconnect;master?.disconnect();analyser?.disconnect();}};
}
