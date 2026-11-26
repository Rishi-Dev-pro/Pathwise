import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runJob } from '../src/features/compiler/service.ts';
import type { WorkerReply } from '../src/features/compiler/types.ts';
import { compareCase } from '../src/features/compiler/engine.ts';

test('compiler jobs cancel cleanly, recover from transport errors, and reuse the idle worker', async t => {
  const workers: FakeWorker[] = [];
  let rejectPost = false;
  class FakeWorker {
    onmessage: ((event: { data: WorkerReply }) => void) | null = null;
    onmessageerror: (() => void) | null = null;
    onerror: (() => void) | null = null;
    terminated = false;

    constructor() { workers.push(this); }
    postMessage() { if (rejectPost) throw new Error('Could not send job'); }
    terminate() { this.terminated = true; }
    send(data: WorkerReply) { this.onmessage?.({ data }); }
  }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: FakeWorker });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Worker', original);
    else Reflect.deleteProperty(globalThis, 'Worker');
  });

  const job = { source: 'int main(void) { return 0; }', stdin: '' };
  const start = (signal = new AbortController().signal) => runJob(job, () => {}, signal);
  const controller = new AbortController();
  const running = start(controller.signal);
  const first = workers[0];
  first.send({ type: 'phase', phase: 'running', diagnostics: 'test warning' });
  assert.equal((await start(AbortSignal.abort())).status, 'cancelled');
  assert.equal(first.terminated, false);
  controller.abort();
  assert.deepEqual(await running, { status: 'cancelled', diagnostics: 'test warning' });
  assert.equal(first.terminated, true);
  assert.equal(first.onmessage, null);

  rejectPost = true;
  assert.equal((await start()).status, 'unavailable');
  assert.equal(workers[1].terminated, true);

  rejectPost = false;
  const unreadable = start();
  workers[2].onmessageerror?.();
  assert.equal((await unreadable).status, 'unavailable');
  assert.equal(workers[2].terminated, true);

  for (let index = 0; index < 2; index++) {
    const completed = start();
    workers[3].send({ type: 'result', result: { status: 'success', diagnostics: '' } });
    assert.equal((await completed).status, 'success');
    assert.equal(workers[3].onmessage, null);
  }
  assert.equal(workers.length, 4);
});

test('compiler grading distinguishes no output from an empty line', () => {
  const silent = { stdout: '', stderr: '', exitCode: 0 };
  const line = { ...silent, stdout: '\n' };
  assert.equal(compareCase(silent, { name: 'Silent', output: '' }), undefined);
  assert.equal(compareCase(line, { name: 'Silent', output: '' }), 'Program output differs.');
  assert.equal(compareCase(line, { name: 'Blank line', output: '\n' }), undefined);
  assert.equal(compareCase(silent, { name: 'Blank line', output: '\n' }), 'Program output differs.');
  assert.equal(compareCase({ ...line, stdout: 'a\r\n' }, { name: 'Exact newline', output: 'a\n' }), undefined);
});
