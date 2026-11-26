import type { Answer, Difficulty, Example, Question } from './model.ts';

export function program(body: string, globals = '', headers = '#include <stdio.h>') {
  return [headers, globals, 'int main(void)\n{\n' + body.trim().split('\n').map(line => line ? '    ' + line : '').join('\n') + '\n    return 0;\n}'].filter(Boolean).join('\n\n') + '\n';
}
export function mcq(correct: string, ...distractors: string[]): Answer {
  const options = [...distractors];
  const position = [...correct].reduce((sum, char) => sum + char.charCodeAt(0), 0) % (options.length + 1);
  options.splice(position, 0, correct);
  return { type: 'mcq', correct, options };
}
export const output = (expected: string): Answer => ({ type: 'output', expected });
export const blank = (...accepted: string[]): Answer => ({ type: 'fill_blank', accepted });
export const literalBlank = (...accepted: string[]): Answer => ({ type: 'fill_blank', accepted, literal: true });

interface Exercise {
  difficulty: Difficulty;
  title: string;
  topic: string;
  description: string;
  hint: string;
  explanation: string;
  mistake: string;
  source: string;
  answer: Answer;
  promptCode?: string;
  input?: string;
  output?: string;
  examples?: Example[];
  cases?: Question['cases'];
  objective?: string;
}
export function unitQuestions(unit: number, first: number, exercises: Exercise[]): Question[] {
  return exercises.map((exercise, index) => {
    const number = first + index;
    return {
      id: 'C-' + String(number).padStart(3, '0'),
      language: 'c',
      unitId: 'unit-' + unit,
      number,
      difficulty: exercise.difficulty,
      title: exercise.title,
      topic: exercise.topic,
      description: exercise.description,
      learningObjective: exercise.objective ?? 'Practise ' + exercise.topic + '.',
      hint: exercise.hint,
      explanation: exercise.explanation,
      commonMistakes: [exercise.mistake],
      answer: exercise.answer,
      promptCode: exercise.promptCode ?? (exercise.answer.type === 'output' ? exercise.source : undefined),
      codeVersions: {
        standardC: exercise.source,
        devCpp: exercise.source,
        notes: 'Save as a .c file and compile in C mode in Dev-C++. Both tabs use the same portable C99 source.',
      },
      examples: exercise.examples ?? [],
      cases: exercise.cases,
      inputDescription: exercise.input,
      outputDescription: exercise.output,
    };
  });
}
