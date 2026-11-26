import type { Question } from './model.ts';
import type { CodeTestCase } from '../../features/compiler/types.ts';

const edgeCases: Record<string, readonly (readonly [string, string])[]> = {
  'C-007': [['0 0', '0'], ['-1000 1000', '0'], ['-7 -9', '-16']],
  'C-009': [['0', '0 0 0'], ['3599', '0 59 59'], ['14399', '3 59 59']],
  'C-015': [['T=-9.5', '-9.5'], ['T=bad', 'Invalid']],
  'C-017': [['-1', ''], ['1', 'Above freezing']],
  'C-018': [['0', 'Even'], ['-20', 'Even'], ['9', 'Odd']],
  'C-022': [['7', '1'], ['1000000', '7']],
  'C-023': [['1', 'Tea'], ['0', 'Unknown']],
  'C-027': [['1', 'Not prime'], ['2', 'Prime'], ['10000', 'Not prime']],
  'C-028': [['0', '0'], ['30010', '1003']],
  'C-029': [['1', '#'], ['4', '   #\n  ##\n ###\n####']],
  'C-030': [['17 17', '17'], ['13 8', '1'], ['12 0', '12']],
  'C-037': [['1 -9', '-9'], ['3 -5 -8 1', '-12']],
  'C-039': [['', '\n'], ['  C  Lab  ', '  C  Lab  ']],
  'C-041': [['rhythm', '0'], ['aeiouaeiou', '10']],
  'C-043': [['5 -6 -8 -6 -9 -8', '-8'], ['2 10 -1', '-1']],
  'C-044': [['4 -1 -1 -1 -1', '-1 4'], ['6 0 -2 3 0 3 0', '0 3\n-2 1\n3 2']],
  'C-045': [['1 0\n0 1\n-2 4\n3 9', '-2 4\n3 9'], ['3 -1\n2 0\n0 0\n0 0', '0 0\n0 0']],
  'C-046': [['a', 'Yes'], ['abba', 'Yes'], ['abcbaq', 'No']],
  'C-047': [['', '\n'], ['  a   b  ', ' a b ']],
  'C-057': [['9 9', '9 9'], ['-2 -8', '-8 -2']],
  'C-059': [['1', '1'], ['10', '3628800']],
  'C-065': [['100001', '2'], ['999999', '54']],
  'C-066': [['x', 'x'], ['abcd', 'dcba']],
  'C-067': [['1 0', '0'], ['5 100 1 2 100 3', '100']],
  'C-069': [['0', ''], ['6 9 0 9 0 0 5', '0 3\n5 1\n9 2']],
  'C-070': [['10', '70'], ['17', '83'], ['100', 'Missing']],
};

const textCases = (name: string, samples: Array<[string, string]>): CodeTestCase[] =>
  samples.map(([input, output], index) => ({ name: 'File case ' + (index + 1), files: { [name]: input }, output, hidden: index > 0 }));

const fileTests: Record<string, CodeTestCase[]> = {
  'C-077': [
    { name: 'Append to an existing log', files: { 'lab-log.txt': 'Previous entry\n' }, output: '', expectedFiles: { 'lab-log.txt': 'Previous entry\nLab complete\n' } },
    { name: 'Create a missing log', output: '', expectedFiles: { 'lab-log.txt': 'Lab complete\n' } },
  ],
  'C-081': [
    { name: 'Write a new roster', output: '', expectedFiles: { 'roster.txt': '10 70\n12 92\n' } },
    { name: 'Replace an existing roster', files: { 'roster.txt': '99 99\n' }, output: '', expectedFiles: { 'roster.txt': '10 70\n12 92\n' } },
  ],
  'C-082': textCases('notes.txt', [['cat\n', '4'], ['', '0'], ['a\n\nb ', '5']]),
  'C-083': [[0, 127, 128, 255, 10], [], [43, 0, 43, 255]].map((bytes, index) => ({
    name: 'Binary case ' + (index + 1), files: { 'source.bin': bytes, 'copy.bin': [1, 2, 3] }, output: '', expectedFiles: { 'copy.bin': bytes }, hidden: index > 0,
  })),
  'C-084': textCases('roster.txt', [['10 70\n12 92\n', '2 162'], ['10 70\n12', 'Invalid'], ['10 101\n', 'Invalid'], ['10 0012', 'Invalid'], ['', '0 0'], ['1 0\n1000 100', '2 100']]),
  'C-085': textCases('notes.txt', [['first\n\nlast', '3'], ['', '0'], ['last\n', '1'], ['\n\n', '2']]),
};

const preserveSpacing = new Set(['C-029', 'C-039', 'C-047']);
export function codeTests(question: Question): CodeTestCase[] {
  if (question.cases) return question.cases;
  const files = fileTests[question.id];
  if (files) return files;
  const exactSpacing = preserveSpacing.has(question.id);
  return [
    ...question.examples.map((example, index) => ({ name: 'Example ' + (index + 1), input: example.input === undefined ? '' : example.input + '\n', output: example.output, exactSpacing })),
    ...(edgeCases[question.id] ?? []).map(([input, output], index) => ({
      name: 'Additional case ' + (index + 1), input: input + '\n', output, hidden: true, exactSpacing,
    })),
  ];
}
