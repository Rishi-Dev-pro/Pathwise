import { useEffect, useState } from 'react';
import type { CompilerResult } from './types';

const labels = { output: 'Output', errors: 'Compiler diagnostics', tests: 'Test Results' } as const;
const messages = {
  success: 'Program executed successfully.',
  'compile-error': 'Compilation failed.',
  'runtime-error': 'Program stopped with a runtime error.',
  timeout: 'Time limit exceeded.',
  cancelled: 'Execution stopped.',
  unavailable: 'Compiler unavailable.',
  'tests-failed': 'Not quite — try again.',
};

export function Console({ result }: { result: CompilerResult | undefined }) {
  const [tab, setTab] = useState<keyof typeof labels>('output');
  useEffect(() => {
    setTab(result?.status === 'compile-error' ? 'errors' : result?.tests ? 'tests' : 'output');
  }, [result]);
  const execution = result?.execution;
  const tests = result?.tests;
  const output = execution?.stdout;
  return <section className="compile-console" aria-label="Compiler console">
    <div className="segmented" role="group" aria-label="Console view">
      {(Object.keys(labels) as Array<keyof typeof labels>).map(key => <button key={key} type="button" aria-pressed={tab === key} onClick={() => setTab(key)}>{labels[key]}</button>)}
    </div>
    {result && <p className="console-status" role="status">
      {tests && result.status === 'success' ? 'Test run completed.' : messages[result.status]}
      {result.message && <> {result.message}</>}
    </p>}
    {tab === 'output' && <div className="console-pane">
      <pre tabIndex={0}>{output || (execution ? '(no standard output)' : 'Run a program to see its output.')}</pre>
      {execution?.stderr && <><h3>Standard error</h3><pre tabIndex={0}>{execution.stderr}</pre></>}
      {execution?.error && <p>{execution.error}</p>}
      {execution?.exitCode !== undefined && execution.exitCode !== null && <p>Exit status {execution.exitCode}</p>}
      {Object.entries(execution?.files ?? {}).map(([name, value]) => <details key={name}><summary>{name}</summary><pre tabIndex={0}>{typeof value === 'string' ? value || '(empty file)' : value.map(byte => byte.toString(16).padStart(2, '0')).join(' ') || '(empty file)'}</pre></details>)}
    </div>}
    {tab === 'errors' && <div className="console-pane"><pre tabIndex={0}>{result?.diagnostics || 'No compiler diagnostics to show.'}</pre></div>}
    {tab === 'tests' && <div className="console-pane">{tests ? <>
      <strong>{tests.filter(test => test.passed).length} / {tests.length} tests passed</strong>
      <ul>{tests.map(test => <li key={test.name}>
        <span>{test.passed ? 'Passed' : 'Failed'} · {test.name}</span>
        {test.reason && <p>{test.reason}</p>}
        {!test.passed && test.expected !== undefined && <details><summary>Compare output</summary>
          {test.input && <><h3>Input</h3><pre>{test.input}</pre></>}
          <h3>Expected</h3><pre>{test.expected || '(no standard output)'}</pre>
          <h3>Actual</h3><pre>{test.actual || '(no standard output)'}</pre>
        </details>}
      </li>)}</ul>
    </> : <p>Check an answer to run the exercise’s tests.</p>}</div>}
  </section>;
}
