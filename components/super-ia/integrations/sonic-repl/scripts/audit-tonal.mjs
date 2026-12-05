// Audit des dictionnaires installés, sans lecture audio ni modification de recettes.
import {readFile} from 'node:fs/promises';
import {Scale,Chord} from '@tonaljs/tonal';
const {rows}=JSON.parse(await readFile(new URL('../strudel/imports/drive-candidates.json',import.meta.url),'utf8'));
const aliases={harmonicMinor:'harmonic minor',minorPentatonic:'minor pentatonic',phrygianDominant:'phrygian dominant',majorPentatonic:'major pentatonic'};
const scales=new Map(),chords=new Map();
for(const row of rows){
 for(const match of row.code.matchAll(/\.scale\(["']([^"']+)["']\)/g)){
  const [root,name]=match[1].split(':');if(!root||!name)continue;
  const key=name,entry=scales.get(key)||{name,recipes:0,examples:[]};entry.recipes++;if(entry.examples.length<3)entry.examples.push(row.id);scales.set(key,entry);
 }
 for(const match of row.code.matchAll(/\bchord\(["']([^"']+)["']\)/g)){
  for(const name of new Set(match[1].match(/[A-G][#b]?[a-zA-Z0-9#+-]*/g)||[])){
   const entry=chords.get(name)||{name,recipes:0,examples:[]};entry.recipes++;if(entry.examples.length<3)entry.examples.push(row.id);chords.set(name,entry);
  }
 }
}
const result={format:'sonic-tonal-dictionary-v1',scales:[...scales.values()].map(e=>{const original=Scale.get('C '+e.name),candidate=Scale.get('C '+(aliases[e.name]||e.name));return {...e,recognized:!original.empty,notes:original.notes,alternative:aliases[e.name]||null,alternativeRecognized:!candidate.empty,alternativeNotes:candidate.notes};}),chords:[...chords.values()].map(e=>{const c=Chord.get(e.name);return {...e,recognized:!c.empty,notes:c.notes,intervals:c.intervals};})};
console.log(JSON.stringify(result,null,2));
