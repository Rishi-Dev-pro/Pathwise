import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { course } from '../src/data/course.ts';
import { codeTests } from '../src/data/questions/code-tests.ts';
import { compareCase, createCompiler, execute } from '../src/features/compiler/engine.ts';

const base = new URL('../public/compiler/browsercc-0.1.1/', import.meta.url);
const compile = await createCompiler(base, async name => new Uint8Array(gunzipSync(await readFile(new URL(name, base)))));
const questions = course.questions.filter(question => question.answer.type === 'code');
let total = 0;
for (const question of questions) {
  const result = await compile(question.codeVersions.standardC);
  assert.ok(result.module, question.id + ': ' + result.diagnostics);
  const cases = codeTests(question);
  assert.ok(cases.length, question.id);
  for (const test of cases) {
    const execution = await execute(result.module, test.input ?? '', test.files, Object.keys(test.expectedFiles ?? {}));
    assert.equal(compareCase(execution, test), undefined, JSON.stringify({ question: question.id, case: test, execution }));
    total++;
  }
  console.log(question.id + ' ' + question.title + ' — ' + cases.length + ' passed');
}
const diagnostics = [
  ['missing semicolon', 'int main(void) { return 0 }', /expected ';'/],
  ['undefined variable', 'int main(void) { return missing; }', /undeclared identifier/],
  ['wrong declaration', 'int f(int); int main(void) { return f(); }', /too few arguments/],
  ['empty source', ' ', /Enter some C source/],
];
for (const [name, code, message] of diagnostics) {
  const result = await compile(code);
  assert.equal(result.module, null);
  assert.match(result.diagnostics, message);
  console.log(name + ' — rejected');
}
for (const [name, source, input, expected] of [
  ['runtime divide by zero', 'int main(void) { volatile int n=0; return 10/n; }', '', { error: /divide by zero|divide result unrepresentable/ }],
  ['large output', '#include <stdio.h>\nint main(void) { for(int i=0;i<40000;i++) putchar(65); }', '', { error: /output limit/ }],
  ['invalid input', '#include <stdio.h>\nint main(void) { int n; if(scanf("%d",&n)!=1) { puts("Invalid"); return 2; } return 0; }', 'abc\n', { exitCode: 2, stdout: 'Invalid\n' }],
  ['nonzero exit status', 'int main(void) { return 7; }', '', { exitCode: 7 }],
  ['independent output streams', '#include <stdio.h>\nint main(void) { puts("normal"); fputs("diagnostic\\n", stderr); }', '', { stdout: 'normal\n', stderr: 'diagnostic\n', exitCode: 0 }],
  ['linear memory cap', '#include <stdlib.h>\nint main(void) { void *p = malloc(65U * 1024U * 1024U); if (p) { free(p); return 1; } return 0; }', '', { exitCode: 0 }],
  ['long source', '/*' + 'x'.repeat(49_965) + '*/\nint main(void) { return 0; }', '', { exitCode: 0 }],
  ['getchar and putchar', '#include <stdio.h>\nint main(void) { int c; while ((c=getchar())!=EOF) putchar(c); }', 'C\n', { stdout: 'C\n', exitCode: 0 }],
  ['switch/while/do-while', '#include <stdio.h>\nint main(void) { int n=0; while(n<2)n++; do{n++;}while(n<3); switch(n){case 3: puts("ok");break;} }', '', { stdout: 'ok\n', exitCode: 0 }],
]) {
  const built = await compile(source);
  assert.ok(built.module, built.diagnostics);
  const result = await execute(built.module, input);
  if (expected.error) assert.match(result.error ?? '', expected.error);
  if (expected.exitCode !== undefined) assert.equal(result.exitCode, expected.exitCode);
  if (expected.stdout !== undefined) assert.equal(result.stdout, expected.stdout);
  if (expected.stderr !== undefined) assert.equal(result.stderr, expected.stderr);
  console.log(name + ' — observed expected result');
}
console.log('Verified ' + total + ' WebAssembly tests across ' + questions.length + ' coding exercises.');
