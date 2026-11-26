import { ConsoleStdout, File, OpenFile, PreopenDirectory, WASI } from '@bjorn3/browser_wasi_shim';
import type { CodeTestCase, Execution, VirtualFiles } from './types.ts';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const outputLimit = 32 * 1024;
const fileLimit = 1024 * 1024;
const clangResource = '/lib/clang/20';
const wasiLib = '/lib/wasm32-wasi';

interface Tool {
  FS: {
    mkdirTree(path: string): void;
    writeFile(path: string, bytes: Uint8Array | string): void;
    readFile(path: string, options: { encoding: 'binary' }): Uint8Array<ArrayBuffer>;
  };
  callMain(args: string[]): number;
}
type Factory = (options: {
  wasmBinary: Uint8Array<ArrayBuffer>;
  thisProgram: string;
  print(text: string): void;
  printErr(text: string): void;
}) => Promise<Tool>;
type AssetLoader = (name: string) => Promise<Uint8Array<ArrayBuffer>>;

function extractSysroot(tar: Uint8Array<ArrayBuffer>) {
  const files: Array<[string, Uint8Array<ArrayBuffer>]> = [];
  let offset = 0;
  while (offset + 512 <= tar.length) {
    const name = decoder.decode(tar.subarray(offset, offset + 100)).split('\0')[0];
    if (!name) break;
    const size = Number.parseInt(decoder.decode(tar.subarray(offset + 124, offset + 136)), 8);
    if (!Number.isFinite(size) || offset + 512 + size > tar.length) throw new Error('The compiler sysroot is damaged.');
    if (!name.endsWith('/')) files.push(['/' + name, tar.subarray(offset + 512, offset + 512 + size)]);
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  return files;
}

export async function createCompiler(base: URL, read: AssetLoader) {
  const clangUrl = new URL('clang.js', base).href;
  const linkerUrl = new URL('lld.js', base).href;
  const [clang, linker, clangBinary, linkerBinary, sysroot] = await Promise.all([
    import(/* @vite-ignore */ clangUrl) as Promise<{ default: Factory }>,
    import(/* @vite-ignore */ linkerUrl) as Promise<{ default: Factory }>,
    read('clang.wasm.gz.bin'), read('lld.wasm.gz.bin'), read('sysroot.tar.gz.bin'),
  ]);
  const files = extractSysroot(sysroot);
  function populate(tool: Tool, librariesOnly = false) {
    for (const [path, content] of files) {
      if (librariesOnly && !path.startsWith('/lib/')) continue;
      tool.FS.mkdirTree(path.slice(0, path.lastIndexOf('/')) || '/');
      tool.FS.writeFile(path, content);
    }
  }
  return async function compile(source: string) {
    let diagnostics = '';
    const log = (line: string) => {
      if (diagnostics.length < outputLimit) diagnostics += (line + '\n').slice(0, outputLimit - diagnostics.length);
    };
    if (!source.trim()) return { diagnostics: 'Enter some C source before compiling.', module: null };
    const frontend = await clang.default({ wasmBinary: clangBinary, thisProgram: 'clang', print: log, printErr: log });
    populate(frontend);
    frontend.FS.writeFile('/main.c', source);
    const result = frontend.callMain([
      '-cc1', '-triple', 'wasm32-unknown-wasi', '-std=c17', '-O0', '-emit-obj',
      '-internal-isystem', clangResource + '/include', '-internal-isystem', '/include/wasm32-wasi',
      '-internal-isystem', '/include', '-ferror-limit', '12', '-o', '/main.o', '/main.c',
    ]);
    if (result !== 0) return { diagnostics, module: null };
    const link = await linker.default({ wasmBinary: linkerBinary, thisProgram: 'wasm-ld', print: log, printErr: log });
    populate(link, true);
    link.FS.writeFile('/main.o', frontend.FS.readFile('/main.o', { encoding: 'binary' }));
    const linked = link.callMain([
      '--max-memory=67108864', '-L' + wasiLib, wasiLib + '/crt1-command.o', '/main.o',
      '-lc', '-lm', clangResource + '/lib/wasm32-unknown-wasi/libclang_rt.builtins.a',
      '-o', '/main.wasm',
    ]);
    if (linked !== 0) return { diagnostics, module: null };
    return { diagnostics, module: await WebAssembly.compile(link.FS.readFile('/main.wasm', { encoding: 'binary' })) };
  };
}

export async function execute(module: WebAssembly.Module, stdin: string, fixtures: VirtualFiles = {}, expectedFiles: string[] = [], listFiles = false): Promise<Execution> {
  let remainingOutput = outputLimit;
  let remainingWrites = fileLimit;
  let pathOperations = 256;
  const stdoutDecoder = new TextDecoder();
  const stderrDecoder = new TextDecoder();
  let stdout = '';
  let stderr = '';
  const limitError = 'Program exceeded the 32 KiB output limit.';
  function consume(data: Uint8Array, channel: 'stdout' | 'stderr') {
    const available = Math.min(data.byteLength, remainingOutput);
    const text = (channel === 'stdout' ? stdoutDecoder : stderrDecoder).decode(data.subarray(0, available), { stream: true });
    if (channel === 'stdout') stdout += text;
    else stderr += text;
    remainingOutput -= available;
    if (available < data.byteLength) throw new Error(limitError);
  }
  const initialFiles = new Map(Object.entries(fixtures).map(([name, data]) =>
    [name, new File(typeof data === 'string' ? encoder.encode(data) : data)]));
  const directory = new PreopenDirectory('.', initialFiles);
  const wasi = new WASI(['main.wasm'], [], [
    new OpenFile(new File(encoder.encode(stdin), { readonly: true })),
    new ConsoleStdout(data => consume(data, 'stdout')),
    new ConsoleStdout(data => consume(data, 'stderr')),
    directory,
  ]);
  const imports = wasi.wasiImport;
  // Prevent WASI's in-memory files or descriptor table from growing without bound.
  const originalOpen = imports.path_open;
  const originalMkdir = imports.path_create_directory;
  imports.path_open = (...args) => --pathOperations < 0 ? 51 : originalOpen(...args);
  imports.path_create_directory = (...args) => --pathOperations < 0 ? 51 : originalMkdir(...args);
  const originalWrite = imports.fd_write;
  const originalPwrite = imports.fd_pwrite;
  const originalAllocate = imports.fd_allocate;
  const originalResize = imports.fd_filestat_set_size;
  function reserve(bytes: bigint, extent: bigint) {
    if (bytes < 0n || extent < 0n || extent > BigInt(fileLimit) || bytes > BigInt(remainingWrites)) return false;
    remainingWrites -= Number(bytes);
    return true;
  }
  let memory: WebAssembly.Memory;
  function vectorSize(pointer: number, count: number) {
    const view = new DataView(memory.buffer);
    if (count < 0 || count > 1024) throw new Error('Too many output buffers.');
    let size = 0n;
    for (let i = 0; i < count; i++) size += BigInt(view.getUint32(pointer + i * 8 + 4, true));
    return size;
  }
  imports.fd_write = (fd, ptr, count, written) => {
    const file = wasi.fds[fd];
    if (file instanceof OpenFile) {
      const size = vectorSize(ptr, count);
      if (!reserve(size, file.file_pos + size)) return 51;
    }
    return originalWrite(fd, ptr, count, written);
  };
  imports.fd_pwrite = (fd, ptr, count, offset, written) => {
    const size = vectorSize(ptr, count);
    return reserve(size, offset + size) ? originalPwrite(fd, ptr, count, offset, written) : 51;
  };
  imports.fd_allocate = (fd, offset, length) => reserve(offset + length, offset + length) ? originalAllocate(fd, offset, length) : 51;
  imports.fd_filestat_set_size = (fd, size) => reserve(size, size) ? originalResize(fd, size) : 51;

  let exitCode: number | null = null;
  let error: string | undefined;
  try {
    const instance = await WebAssembly.instantiate(module, { wasi_snapshot_preview1: imports });
    memory = instance.exports.memory as WebAssembly.Memory;
    exitCode = wasi.start(instance as Parameters<WASI['start']>[0]);
  } catch (cause) {
    error = cause instanceof Error ? cause.message : 'The WebAssembly program stopped unexpectedly.';
  }
  const outputs: VirtualFiles = Object.create(null);
  const names = listFiles ? [...directory.dir.contents.keys()] : expectedFiles;
  const isBinary = (name: string) => name.endsWith('.bin') || Array.isArray(fixtures[name]);
  for (const name of names) {
    const file = directory.dir.contents.get(name);
    if (file instanceof File && (!listFiles || file.data.byteLength <= 4096)) {
      outputs[name] = isBinary(name) ? Array.from(file.data) : decoder.decode(file.data);
    }
  }
  return {
    stdout: stdout + stdoutDecoder.decode(), stderr: stderr + stderrDecoder.decode(), exitCode, error, files: outputs,
  };
}

export function compareCase(result: Execution, test: CodeTestCase) {
  function normalize(value: string) {
    const normalized = value.replace(/\r\n?/g, '\n');
    if (test.output === '' || test.output.endsWith('\n')) return normalized;
    const lines = normalized.replace(/\n$/, '').split('\n');
    return lines.map(line => test.exactSpacing ? line : line.trimEnd()).join('\n');
  }
  if (result.error) return 'Runtime error: ' + result.error;
  if (result.exitCode !== 0) return 'Program exited with status ' + result.exitCode + '.';
  if (normalize(result.stdout) !== normalize(test.output)) return 'Program output differs.';
  for (const [name, expected] of Object.entries(test.expectedFiles ?? {})) {
    const actual = result.files?.[name];
    if (actual === undefined) return 'Expected file was not produced: ' + name + '.';
    if (typeof expected === 'string' && actual === expected) continue;
    if (Array.isArray(expected) && Array.isArray(actual) && expected.length === actual.length &&
        expected.every((value, index) => value === actual[index])) continue;
    return 'File contents differ: ' + name + '.';
  }
  return undefined;
}
