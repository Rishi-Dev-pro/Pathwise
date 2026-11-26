import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { course } from '../src/data/course.ts';
import { codeTests } from '../src/data/questions/code-tests.ts';

const compiler = process.argv[2] ?? 'cc';
const driver = /^zig(?:\.exe)?$/i.test(basename(compiler)) ? ['cc'] : [];
const directory = mkdtempSync(join(tmpdir(), 'c-studio-'));
const clean = text => text.replace(/\r\n/g, '\n').replace(/\n$/, '');
function run(command, args, input, cwd = directory) {
  const result = spawnSync(command, args, { cwd, encoding: 'utf8', input, timeout: 120000 });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr || result.stdout || command);
  return result.stdout;
}
try {
  const sourceFiles = [];
  let combined = '#include <ctype.h>\n#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n';
  for (const q of course.questions) {
    const c = q.codeVersions.standardC;
    assert.equal(q.codeVersions.devCpp, c, q.id);
    const filename = q.id + '.c';
    writeFileSync(join(directory, filename), c);
    sourceFiles.push(filename);
    const prefix = 'exercise_' + q.number;
    const symbols = ['main', 'Result', 'ResultView', 'double_it', 'area', 'show', 'bump', 'increment', 'twice', 'swap', 'sum', 'factorial', 'digit_sum', 'find'];
    combined += symbols.map(symbol => '#define ' + symbol + ' ' + prefix + '_' + symbol + '\n').join('');
    combined += c.replace(/^#include.*$/gm, '') + '\n';
    combined += symbols.map(symbol => '#undef ' + symbol + '\n').join('');
  }
  for (let start = 0; start < sourceFiles.length; start += 8) {
    run(compiler, [...driver, '-std=c99', '-pedantic-errors', '-Wall', '-Wextra', '-Werror', '-fsyntax-only', ...sourceFiles.slice(start, start + 8)]);
  }
  console.log('Passed strict C99 checks for ' + sourceFiles.length + ' standalone references.');
  const target = join(directory, process.platform === 'win32' ? 'references.exe' : 'references');
  combined += 'int main(int argc, char **argv) { if (argc != 2) return 2; switch (atoi(argv[1])) {\n';
  combined += course.questions.map(q => 'case ' + q.number + ': return exercise_' + q.number + '_main();\n').join('');
  combined += '} return 2; }\n';
  writeFileSync(join(directory, 'all.c'), combined);
  run(compiler, [...driver, '-std=c99', 'all.c', '-o', target]);

  let checked = 0;
  for (const q of course.questions) {
    const cases = q.answer.type === 'code' ? codeTests(q) : q.answer.type === 'output' ? [{ output: q.answer.expected }] : q.examples;
    for (const example of cases) {
      const fixture = example.files || example.expectedFiles ? mkdtempSync(join(directory, 'case-')) : directory;
      for (const [name, value] of Object.entries(example.files ?? {})) {
        writeFileSync(join(fixture, name), typeof value === 'string' ? value : Buffer.from(value));
      }
      const output = run(target, [String(q.number)], example.input, fixture);
      const expected = example.output;
      const actual = expected === '' || expected.endsWith('\n') ? output.replace(/\r\n/g, '\n') : clean(output);
      assert.equal(actual, expected, q.id);
      for (const [name, expected] of Object.entries(example.expectedFiles ?? {})) {
        const actual = readFileSync(join(fixture, name));
        if (typeof expected === 'string') assert.equal(actual.toString().replace(/\r\n/g, '\n'), expected, q.id);
        else assert.deepEqual(actual, Buffer.from(expected), q.id);
      }
      checked++;
    }
  }
  console.log('Compiled ' + sourceFiles.length + ' standalone C99 references and checked ' + checked + ' outputs and file examples.');
} finally {
  rmSync(directory, { recursive: true, force: true });
}
