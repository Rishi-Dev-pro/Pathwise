import type { Answer } from '../data/questions/model.ts';

function normalizeOutput(value: string) {
  return value.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
    .map(line => line.trim().replace(/[ \t]+/g, ' ')).join('\n');
}
function blankTokens(value: string) {
  return (value.trim().replace(/;$/, '').match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\w+|->|<=|>=|==|!=|&&|\|\||\+\+|--|\S/g) ?? []).join('\u0000');
}
export function evaluate(answer: Answer, value: string): boolean | null {
  switch (answer.type) {
    case 'mcq': return value === answer.correct;
    case 'output': return normalizeOutput(value) === normalizeOutput(answer.expected);
    case 'fill_blank': return answer.accepted.some(accepted => blankTokens(accepted) === blankTokens(value));
    case 'code': return null;
  }
}
