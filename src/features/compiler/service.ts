import type { CompilerPhase, CompilerResult, Job, WorkerReply } from './types';

const budgets = { loading: 90_000, compiling: 20_000, running: 3_000, testing: 3_000 } as const;
let worker: Worker | undefined;
let stopActive: (() => void) | undefined;

export function runJob(job: Job, phaseChanged: (phase: CompilerPhase) => void, signal: AbortSignal): Promise<CompilerResult> {
  if (signal.aborted) return Promise.resolve({ status: 'cancelled', diagnostics: '' });
  stopActive?.();
  return new Promise(resolve => {
    let active: Worker;
    try {
      active = worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    } catch {
      resolve({ status: 'unavailable', diagnostics: '', message: 'This browser could not start the compiler worker.' });
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    let finished = false;
    let diagnostics = '';
    function finish(result: CompilerResult, terminate = false) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      stopActive = undefined;
      active.onmessage = null;
      active.onerror = null;
      active.onmessageerror = null;
      if (terminate) {
        active.terminate();
        if (worker === active) worker = undefined;
      }
      resolve(result);
    }
    function cancel() {
      finish({ status: 'cancelled', diagnostics }, true);
    }
    function arm(phase: CompilerPhase) {
      clearTimeout(timer);
      timer = setTimeout(() => finish({
        status: 'timeout', diagnostics,
        message: phase === 'loading' ? 'The compiler took too long to load. Try again.' :
          phase === 'compiling' ? 'Compilation exceeded 20 seconds.' : 'Program exceeded the 3-second limit.',
      }, true), budgets[phase]);
      phaseChanged(phase);
    }
    stopActive = cancel;
    signal.addEventListener('abort', cancel, { once: true });
    const failed = () => finish({ status: 'unavailable', diagnostics, message: 'The compiler worker stopped unexpectedly. Try again.' }, true);
    active.onerror = failed;
    active.onmessageerror = failed;
    active.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (data.type === 'phase') {
        diagnostics = data.diagnostics ?? diagnostics;
        arm(data.phase);
      }
      else finish(data.result, data.result.status === 'unavailable');
    };
    try {
      arm('loading');
      if (!finished) active.postMessage(job);
    } catch {
      failed();
    }
  });
}
