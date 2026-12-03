// Knowledge Studio — Mother Writer : un seul moteur d'édition cohérent (zone native + barre
// d'outils), autosave configurable, recherche/remplacement, annuler/rétablir, modèles.
// Le Markdown source reste la référence ; la prévisualisation en est dérivée (Reader).
import { useEffect, useRef, useState } from 'react';
import { wrapSelection, linePrefix, insertBlock, searchReplace, countOccurrences, wikilink, renderTemplate, TEMPLATES } from '../../../dist/web/writer-ops.js';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSave: () => void;
  // Contenu confirmé par le serveur (note chargée ou dernière écriture réussie),
  // tenu à jour par Memory via le SaveController. Le brouillon n'est jamais sa
  // propre référence de sauvegarde.
  savedValue: string;
  readonly: boolean;
  autosave: boolean;
  onToggleAutosave: () => void;
}

export default function Writer({ value, onChange, onSave, savedValue, readonly, autosave, onToggleAutosave }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [srQuery, setSrQuery] = useState('');
  const [srReplace, setSrReplace] = useState('');
  const [showSr, setShowSr] = useState(false);
  const [showTpl, setShowTpl] = useState(false);
  // onSave est recopié dans une ref pour ne pas réarmer le timer d'autosave à chaque rendu.
  const onSaveRef = useRef(onSave);
  useEffect(() => { onSaveRef.current = onSave; }, [onSave]);

  const state = () => ({ value, selectionStart: ref.current?.selectionStart ?? value.length, selectionEnd: ref.current?.selectionEnd ?? value.length });
  const commit = (r: { value: string; selectionStart: number; selectionEnd: number }) => {
    setUndoStack((u) => [...u.slice(-99), value]);
    setRedoStack([]);
    onChange(r.value);
    requestAnimationFrame(() => { const t = ref.current; if (t) { t.focus(); t.setSelectionRange(r.selectionStart, r.selectionEnd); } });
  };
  const undo = () => { if (!undoStack.length) return; const prev = undoStack[undoStack.length - 1]; setUndoStack((u) => u.slice(0, -1)); setRedoStack((r) => [...r, value]); onChange(prev); };
  const redo = () => { if (!redoStack.length) return; const next = redoStack[redoStack.length - 1]; setRedoStack((r) => r.slice(0, -1)); setUndoStack((u) => [...u, value]); onChange(next); };

  // Autosave configurable (désactivée par défaut, délai 4 s). La comparaison
  // porte sur la référence confirmée par le serveur, jamais modifiée ici : un
  // succès de sauvegarde met à jour savedValue et réarme le timer.
  useEffect(() => {
    if (!autosave || readonly) return;
    const t = setTimeout(() => { if (value !== savedValue) onSaveRef.current(); }, 4000);
    return () => clearTimeout(t);
  }, [value, autosave, readonly, savedValue]);

  const bar = (label: string, title: string, fn: () => void) => (
    <button key={label} title={title} disabled={readonly} onClick={(e) => { e.preventDefault(); fn(); }}>{label}</button>
  );

  return (
    <div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 2, marginBottom: 6 }}>
        {bar('H1', 'Titre 1', () => commit(linePrefix(state(), '# ')))}
        {bar('H2', 'Titre 2', () => commit(linePrefix(state(), '## ')))}
        {bar('H3', 'Titre 3', () => commit(linePrefix(state(), '### ')))}
        {bar('B', 'Gras', () => commit(wrapSelection(state(), '**')))}
        {bar('I', 'Italique', () => commit(wrapSelection(state(), '*')))}
        {bar('Code', 'Code inline', () => commit(wrapSelection(state(), '`')))}
        {bar('Liste', 'Liste à puces', () => commit(linePrefix(state(), '- ')))}
        {bar('☐', 'Case à cocher', () => commit(linePrefix(state(), '- [ ] ')))}
        {bar('❝', 'Citation', () => commit(linePrefix(state(), '> ')))}
        {bar('🔗', 'Wikilink [[...]]', () => commit(wikilink(state())))}
        {bar('🖼', 'Image', () => commit(insertBlock(state(), '![alt](chemin/image.png)')))}
        {bar('▦', 'Tableau', () => commit(insertBlock(state(), '| Col A | Col B |\n|-------|-------|\n| 1 | 2 |')))}
        {bar('```', 'Bloc de code', () => commit(insertBlock(state(), '```\ncode\n```')))}
        {bar('🔍', 'Rechercher/remplacer', () => setShowSr(!showSr))}
        {bar('↶', 'Annuler', undo)}
        {bar('↷', 'Rétablir', redo)}
        {bar('📄', 'Modèles', () => setShowTpl(!showTpl))}
        <label className="muted" style={{ marginLeft: 8 }}>
          <input type="checkbox" checked={autosave} onChange={onToggleAutosave} disabled={readonly} /> autosave 4 s
        </label>
        <button className="primary" onClick={() => onSaveRef.current()} disabled={readonly || value === savedValue}>Enregistrer</button>
      </div>
      {showSr && (
        <div className="row" style={{ gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
          <input placeholder="Rechercher…" value={srQuery} onChange={(e) => setSrQuery(e.target.value)} style={{ minWidth: 160 }} />
          <input placeholder="Remplacer par…" value={srReplace} onChange={(e) => setSrReplace(e.target.value)} style={{ minWidth: 160 }} />
          <span className="muted">{countOccurrences(value, srQuery)} occurrence(s)</span>
          <button onClick={() => { const r = searchReplace(state(), srQuery, srReplace, false); if (r.count) commit(r.result); }}>Suivant</button>
          <button onClick={() => { const r = searchReplace(state(), srQuery, srReplace, true); commit(r.result); }}>Tout remplacer</button>
        </div>
      )}
      {showTpl && (
        <div className="row" style={{ gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
          {Object.keys(TEMPLATES).map((t) => (
            <button key={t} onClick={() => { commit(insertBlock(state(), renderTemplate(t))); setShowTpl(false); }}>{t}</button>
          ))}
        </div>
      )}
      <textarea
        ref={ref}
        className="doc-editor"
        value={value}
        readOnly={readonly}
        onChange={(e) => { setUndoStack((u) => [...u.slice(-99), value]); setRedoStack([]); onChange(e.target.value); }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (!readonly) onSaveRef.current(); }
          if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
          if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
        }}
        style={{ width: '100%', minHeight: '50vh' }}
        spellCheck={false}
      />
    </div>
  );
}
