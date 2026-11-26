import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, drawSelection, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from '@codemirror/language';
import { cpp } from '@codemirror/lang-cpp';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { tags } from '@lezer/highlight';

const cHighlighting = HighlightStyle.define([
  { tag: tags.variableName, class: 'syntax-variable' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName)], class: 'syntax-function' },
  { tag: tags.keyword, class: 'syntax-keyword' },
  { tag: tags.typeName, class: 'syntax-type' },
  { tag: [tags.processingInstruction, tags.meta, tags.special(tags.name)], class: 'syntax-directive' },
  { tag: [tags.string, tags.character, tags.escape], class: 'syntax-string' },
  { tag: tags.special(tags.string), class: 'syntax-header' },
  { tag: [tags.number, tags.bool, tags.null], class: 'syntax-number' },
  { tag: tags.operator, class: 'syntax-operator' },
  { tag: tags.separator, class: 'syntax-separator' },
  { tag: tags.bracket, class: 'syntax-bracket' },
  { tag: tags.comment, class: 'syntax-comment' },
]);

export default function Editor({ value, onChange, limit }: { value: string; onChange: (value: string) => void; limit: number }) {
  const parent = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const state = useRef({ value, onChange });
  const external = useRef(false);
  state.current = { value, onChange };

  useEffect(() => {
    if (!parent.current) return;
    const instance = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: state.current.value,
        extensions: [
          lineNumbers(), drawSelection(), highlightActiveLine(), highlightActiveLineGutter(), history(),
          keymap.of([...defaultKeymap, ...historyKeymap]), cpp(), indentUnit.of('    '), indentOnInput(), bracketMatching(),
          syntaxHighlighting(cHighlighting),
          EditorView.contentAttributes.of({ 'aria-label': 'C code draft', 'aria-describedby': 'draft-status', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off' }),
          EditorState.changeFilter.of(transaction => external.current || transaction.newDoc.length <= limit),
          EditorView.updateListener.of(update => {
            if (update.docChanged && !external.current) state.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = instance;
    return () => { instance.destroy(); view.current = null; };
  }, [limit]);

  useEffect(() => {
    const instance = view.current;
    if (!instance || instance.state.doc.toString() === value) return;
    external.current = true;
    try {
      instance.dispatch({ changes: { from: 0, to: instance.state.doc.length, insert: value } });
    } finally {
      external.current = false;
    }
  }, [value]);

  return <div ref={parent} className="c-editor" />;
}
