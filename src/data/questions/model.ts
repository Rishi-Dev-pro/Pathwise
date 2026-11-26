import type { CodeTestCase } from '../../features/compiler/types.ts';

// Numeric values keep existing difficulty URLs working.
export type Difficulty = 1 | 2 | 3;
export type CodeVersion = 'standardC' | 'devCpp';
export type Answer =
  | { type: 'mcq'; options: string[]; correct: string }
  | { type: 'output'; expected: string }
  | { type: 'fill_blank'; accepted: string[]; literal?: boolean }
  | { type: 'code' };

export interface Example {
  input?: string;
  output: string;
  explanation?: string;
}
export interface Question {
  id: string;
  language: string;
  unitId: string;
  number: number;
  difficulty: Difficulty;
  title: string;
  topic: string;
  description: string;
  learningObjective: string;
  hint: string;
  explanation: string;
  commonMistakes: string[];
  codeVersions: Record<CodeVersion, string> & { notes: string };
  promptCode?: string;
  answer: Answer;
  examples: Example[];
  cases?: CodeTestCase[];
  inputDescription?: string;
  outputDescription?: string;
}
export interface Unit {
  id: string;
  roman: string;
  title: string;
  shortTitle: string;
  description: string;
  color: string;
}
export interface Course {
  language: string;
  title: string;
  syllabus: string;
  units: Unit[];
  questions: Question[];
  versions: Record<CodeVersion, string>;
}
