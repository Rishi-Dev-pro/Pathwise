import { useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

const pattern = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b(?:int|long|void|char|double|float|size_t|const|unsigned|struct|static|return|if|else|while|for|do|break|continue|switch|case|default|goto|sizeof|NULL|EOF|FILE)\b|\b\d+(?:\.\d+)?(?:UL)?\b)/gm;

export function CodeBlock({ code, label = 'C source', copy = false }: { code: string; label?: string; copy?: boolean }) {
  const [result, setResult] = useState('');
  const pre = useRef<HTMLPreElement>(null);
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setResult('Copied');
    } catch {
      const selection = window.getSelection();
      if (selection && pre.current) {
        pre.current.focus({ preventScroll: true });
        const range = document.createRange();
        range.selectNodeContents(pre.current);
        selection.removeAllRanges();
        selection.addRange(range);
        setResult('Code selected. Use your device’s copy command.');
      } else {
        setResult('Select and copy the source below.');
      }
    }
  }
  return <div className="code-block">
    <div className="code-toolbar"><span>{label}</span>{copy && <button type="button" onClick={copyCode}>{result === 'Copied' ? <Check size={15} /> : <Copy size={15} />}{result === 'Copied' ? 'Copied' : 'Copy code'}</button>}</div>
    <pre ref={pre} tabIndex={0} aria-label={label}><code>{code.split(pattern).map((token, i) => {
      if (i % 2 === 0) return token;
      const type = token.trimStart().startsWith('#') ? 'directive' : token.startsWith('/') ? 'comment' : /^["']/.test(token) ? 'string' : /^\d/.test(token) ? 'number' : 'keyword';
      return <span key={i} className={'syntax-' + type}>{token}</span>;
    })}</code></pre>
    {result && <span role="status" className={result === 'Copied' ? 'sr-only' : 'copy-feedback'}>{result}</span>}
  </div>;
}
