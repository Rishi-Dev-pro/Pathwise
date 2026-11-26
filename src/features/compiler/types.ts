export type VirtualFiles = Record<string, string | number[]>;

export interface CodeTestCase {
  name: string;
  input?: string;
  output: string;
  files?: VirtualFiles;
  expectedFiles?: VirtualFiles;
  hidden?: boolean;
  exactSpacing?: boolean;
}

export interface Execution {
  stdout: string;
  stderr: string;
  exitCode: number | null;
  error?: string;
  files?: VirtualFiles;
}

export interface CaseResult {
  name: string;
  passed: boolean;
  reason?: string;
  input?: string;
  expected?: string;
  actual?: string;
}

export interface CompilerResult {
  status: 'success' | 'compile-error' | 'runtime-error' | 'timeout' | 'cancelled' | 'unavailable' | 'tests-failed';
  diagnostics: string;
  execution?: Execution;
  tests?: CaseResult[];
  message?: string;
}

export interface Job {
  source: string;
  stdin: string;
  files?: VirtualFiles;
  tests?: CodeTestCase[];
}
export type CompilerPhase = 'loading' | 'compiling' | 'running' | 'testing';
export type WorkerReply =
  | { type: 'phase'; phase: CompilerPhase; diagnostics?: string }
  | { type: 'result'; result: CompilerResult };
