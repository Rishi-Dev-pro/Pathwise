import { compareCase, createCompiler, execute } from './engine';
import type { CompilerResult, Job, WorkerReply } from './types';

const send = (message: WorkerReply) => self.postMessage(message);
const base = new URL(import.meta.env.BASE_URL + 'compiler/browsercc-0.1.1/', self.location.href);
let compiler: ReturnType<typeof createCompiler> | undefined;
async function readAsset(name: string) {
  try {
    const response = await fetch(new URL(name, base));
    if (!response.ok || !response.body) throw new Error('HTTP ' + response.status);
    return new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  } catch (error) {
    throw new Error('Could not load ' + name + ': ' + (error instanceof Error ? error.message : String(error)), { cause: error });
  }
}

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  let diagnostics = '';
  let result: CompilerResult;
  try {
    if (!compiler) {
      send({ type: 'phase', phase: 'loading' });
      compiler = createCompiler(base, readAsset);
    }
    const compile = await compiler;
    send({ type: 'phase', phase: 'compiling' });
    const built = await compile(data.source);
    diagnostics = built.diagnostics;
    if (!built.module) {
      result = { status: 'compile-error', diagnostics };
    } else if (data.tests) {
      const tests = [];
      for (const test of data.tests) {
        send({ type: 'phase', phase: 'testing', diagnostics: tests.length === 0 ? diagnostics : undefined });
        const execution = await execute(built.module, test.input ?? '', test.files, Object.keys(test.expectedFiles ?? {}));
        const reason = compareCase(execution, test);
        tests.push({
          name: test.name, passed: !reason, reason,
          input: test.hidden ? undefined : test.input,
          expected: test.hidden ? undefined : test.output,
          actual: test.hidden ? undefined : execution.stdout,
        });
      }
      result = { diagnostics, tests, status: tests.length && tests.every(test => test.passed) ? 'success' : 'tests-failed' };
    } else {
      send({ type: 'phase', phase: 'running', diagnostics });
      const execution = await execute(built.module, data.stdin, data.files, [], true);
      result = { status: !execution.error && execution.exitCode === 0 ? 'success' : 'runtime-error', diagnostics, execution };
    }
  } catch (error) {
    compiler = undefined;
    result = { status: 'unavailable', diagnostics, message: error instanceof Error ? error.message : 'The compiler stopped unexpectedly.' };
  }
  send({ type: 'result', result });
};
