import type { Answer } from '../data/questions/model.ts';

function normalizeOutput(value: string) {
  return value.replace(/\r\n?/g, '\n').replace(/\n$/, '').split('\n')
    .map(line => {
      const trimmed = line.trim();
      return /^[+\-\d.eE \t]+$/.test(trimmed) ? trimmed.replace(/[ \t]+/g, ' ') : trimmed;
    }).join('\n');
}
function blankTokens(value: string) {
  return (value.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\w+|->|<=|>=|==|!=|&&|\|\||\+\+|--|\S/g) ?? []).join('\u0000');
}
export function evaluate(answer: Answer, value: string): boolean | null {
  switch (answer.type) {
    case 'mcq': return value === answer.correct;
    case 'output': return normalizeOutput(value) === normalizeOutput(answer.expected);
    case 'fill_blank': {
      const normalized = answer.literal ? value.trim() : blankTokens(value);
      return answer.accepted.some(accepted => (answer.literal ? accepted : blankTokens(accepted)) === normalized);
    }
    case 'code': return null;
  }
}
