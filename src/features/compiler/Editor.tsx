import { useEffect, useRef } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, drawSelection, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
import { bracketMatching, defaultHighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { cpp } from '@codemirror/lang-cpp';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';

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
          lineNumbers(), drawSelection(), highlightActiveLine(), history(),
          keymap.of([...defaultKeymap, ...historyKeymap]), cpp(), indentOnInput(), bracketMatching(),
          syntaxHighlighting(defaultHighlightStyle, { fallback: true }),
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
