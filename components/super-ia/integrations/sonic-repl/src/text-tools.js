import {EditorState} from '@codemirror/state';
import {EditorView,Decoration,WidgetType,keymap} from '@codemirror/view';
import {javascript} from '@codemirror/lang-javascript';
import {syntaxHighlighting,HighlightStyle} from '@codemirror/language';
import {tags} from '@lezer/highlight';
import {autocompletion} from '@codemirror/autocomplete';
import {history,historyKeymap,undo,redo,isolateHistory} from '@codemirror/commands';
import {tracks,parameters,changeEffect,addEffect,trackAnnotations} from './track-editor.js';

const choices=['gain(.15)','lpf(800)','hpf(180)','room(.3)','delay(.25)','pan(.5)','fast(2)','slow(2)','rev()','decay(.1)','sustain(0)'];
const colors=HighlightStyle.define([{tag:tags.comment,color:'#6f8779',fontStyle:'italic'},{tag:tags.string,color:'#ffd166'},{tag:tags.number,color:'#43e6ff',fontWeight:'bold'},{tag:tags.variableName,color:'#e3f9d8'},{tag:tags.propertyName,color:'#7dff8a',fontWeight:'bold'},{tag:tags.function(tags.variableName),color:'#ff8cde',fontWeight:'bold'},{tag:tags.keyword,color:'#ff9f68',fontWeight:'bold'},{tag:[tags.operator,tags.punctuation],color:'#c6cfff'}]);

class TrackAnnotation extends WidgetType{
 constructor(label){super();this.label=label;}
 eq(other){return this.label===other.label;}
 toDOM(){const el=document.createElement('span');el.className='sonic-track-annotation';el.textContent='// '+this.label;el.title='Annotation automatique · non enregistrée dans le code';return el;}
 ignoreEvent(){return true;}
}
class SliderWidget extends WidgetType{
 constructor(target,e,replace,status,live){super();this.target=target;this.effect=e;this.replace=replace;this.status=status;this.live=live;}
 eq(other){return this.target.start===other.target.start&&this.target.text===other.target.text&&this.effect.name===other.effect.name&&this.effect.param.start===other.effect.param.start;}
 updateDOM(dom,view){const input=dom.querySelector('input');if(dom.dataset.effect!==this.effect.name||Number(dom.dataset.start)!==this.target.start)return false;dom._target=this.target;input.value=this.effect.param.text;dom.querySelector('span').textContent=this.effect.name+' '+Number(this.effect.param.text);return true;}
 toDOM(view){
  const e=this.effect,range=parameters[e.name],wrap=document.createElement('span'),slider=document.createElement('input'),label=document.createElement('span');
  wrap.className='inline-parameter';wrap.dataset.effect=e.name;wrap.dataset.start=this.target.start;wrap._target=this.target;slider.type='range';slider.min=range[0];slider.max=range[1];slider.step=range[2];slider.value=e.param.text;slider.setAttribute('aria-label',e.name+' '+this.target.text.slice(0,30));label.textContent=e.name+' '+Number(e.param.text);
  
  slider.oninput=()=>{label.textContent=e.name+' '+slider.value;try{const before=view.state.doc.toString();const after=changeEffect(before,wrap._target,e.name,Number(slider.value));if(after===before)return;const from=wrap._target.effects.find(f=>f.name===e.name)?.param?.start;const to=wrap._target.effects.find(f=>f.name===e.name)?.param?.end;if(from===undefined||to===undefined)throw Error('Paramètre non numérique');const newValue=after.slice(from,after.length-(before.length-to));view.dispatch({changes:{from,to,insert:newValue}});wrap._target=tracks(after).find(t=>t.start===wrap._target.start);this.live(before,after);}catch(err){this.status(err.message);}};
  slider.onchange=()=>{};
  slider.title='Molette : ajuster · Maj : 5 pas';
  slider.addEventListener('wheel',event=>{if(!event.deltaY||event.ctrlKey||event.metaKey)return;event.preventDefault();event.stopPropagation();const value=Math.max(range[0],Math.min(range[1],Number(slider.value)-Math.sign(event.deltaY)*range[2]*(event.shiftKey?5:1)));slider.value=String(Number(value.toFixed(6)));slider.dispatchEvent(new Event('input',{bubbles:true}));},{passive:false});
  wrap.append(slider,label);return wrap;
 }
 ignoreEvent(){return true;}
}
export function setupTextTools(editor,replace,status,live,onChange=()=>{}){
 const root=editor.parentElement,host=document.createElement('div');host.className='hybrid-editor';root.insertBefore(host,editor);
 const original=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value');
 const decorate=state=>{
  const code=state.doc.toString(),items=[];
  for(const annotation of trackAnnotations(code)){
   const line=state.doc.lineAt(annotation.start);
   if(code.slice(line.from,annotation.start).trim())continue;
   items.push(Decoration.widget({widget:new TrackAnnotation(annotation.label),side:-1}).range(annotation.start));
  }
  for(const t of tracks(code))for(const e of t.effects){
   const range=parameters[e.name],n=Number(e.param?.text);
   if(!range||!e.param||n<range[0]||n>range[1])continue;
   items.push(Decoration.widget({widget:new SliderWidget(t,e,replace,status,live),side:1}).range(e.end));
  }
  return Decoration.set(items,true);
 };
 const completion=context=>{
  const word=context.matchBefore(/\.\w*/);if(!word)return null;
  const target=tracks(context.state.doc.toString()).find(t=>t.start<=word.from&&t.end>=word.from);
  if(!target)return null;
  return {from:word.from+1,options:choices.filter(c=>!target.effects.some(e=>e.name===c.split('(')[0])).map(c=>({label:c.split('(')[0],type:'function',apply:c,detail:c}))};
 };
 let view;
 const state=EditorState.create({doc:original.get.call(editor),extensions:[javascript(),syntaxHighlighting(colors),history(),autocompletion({override:[completion]}),EditorView.decorations.compute(['doc'],decorate),EditorView.lineWrapping,keymap.of([{key:'Mod-Enter',run:()=>{document.getElementById('update').click();return true;}},{key:'Alt-Enter',run:()=>{document.getElementById('update').click();return true;}},{key:'Mod-.',run:()=>{document.getElementById('stop').click();return true;}},...historyKeymap]),EditorView.updateListener.of(u=>{if(u.docChanged){original.set.call(editor,u.state.doc.toString());onChange();}})]});
 view=new EditorView({state,parent:host});
 // Garder le contrat textarea du transport, des snapshots et de la recette navigateur.
 Object.defineProperty(editor,'value',{configurable:true,get(){return view.state.doc.toString();},set(value){const s=String(value);if(s!==view.state.doc.toString())view.dispatch({changes:{from:0,to:view.state.doc.length,insert:s},annotations:isolateHistory.of('full')});}});
 editor.hidden=true;editor.focus=()=>view.focus();
 const selected=()=>{const at=view.state.selection.main.head,list=tracks(view.state.doc.toString());return list.find(t=>at>=t.start&&at<=t.end)||list[0];};
 return {refresh(){view.requestMeasure();},selected,undo:()=>undo(view),redo:()=>redo(view),dispose(){view.destroy();delete editor.value;host.remove();editor.hidden=false;}};
}
