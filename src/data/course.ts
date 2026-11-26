import type { Course, Difficulty, Question } from './questions/model.ts';
import { unit1 } from './questions/unit-1.ts';
import { unit2 } from './questions/unit-2.ts';
import { unit3 } from './questions/unit-3.ts';
import { unit4 } from './questions/unit-4.ts';
import { unit5 } from './questions/unit-5.ts';
import { expandedUnit1 } from './questions/expanded-unit-1.ts';
import { expandedUnit2 } from './questions/expanded-unit-2.ts';
import { expandedUnit3 } from './questions/expanded-unit-3.ts';
import { expandedUnit4 } from './questions/expanded-unit-4.ts';
import { expandedUnit5 } from './questions/expanded-unit-5.ts';

const adjustedLevels: Partial<Record<string, Difficulty>> = {
  'C-008': 1, 'C-012': 1, 'C-023': 1,
  'C-014': 2, 'C-016': 2, 'C-027': 2, 'C-028': 2, 'C-054': 2, 'C-055': 2, 'C-082': 2,
};
const originalQuestions = [...unit1, ...unit2, ...unit3, ...unit4, ...unit5];
const expandedQuestions = [...expandedUnit1, ...expandedUnit2, ...expandedUnit3, ...expandedUnit4, ...expandedUnit5];

export const course: Course = {
  language: 'c',
  title: 'Problem Solving using C with Lab',
  syllabus: 'BCA · SEC101',
  versions: { standardC: 'Standard C', devCpp: 'Dev-C++ Compatible' },
  units: [
    { id: 'unit-1', roman: 'I', title: 'C Fundamentals', shortTitle: 'Fundamentals', description: 'Syntax, data types, operators, and input and output.', color: 'fern' },
    { id: 'unit-2', roman: 'II', title: 'Decision Making and Looping', shortTitle: 'Decisions & loops', description: 'Conditions, branching, and repeating instructions.', color: 'lake' },
    { id: 'unit-3', roman: 'III', title: 'Arrays and Strings', shortTitle: 'Arrays & strings', description: 'Collections, matrices, and working with text.', color: 'honey' },
    { id: 'unit-4', roman: 'IV', title: 'Functions, Pointers and Dynamic Memory Allocation', shortTitle: 'Functions & pointers', description: 'Reusable functions, addresses, and managing memory.', color: 'plum' },
    { id: 'unit-5', roman: 'V', title: 'File Handling', shortTitle: 'File handling', description: 'Read, write, and manage text and binary files.', color: 'brick' },
  ],
  questions: [
    ...originalQuestions.map(q => ({ ...q, difficulty: adjustedLevels[q.id] ?? q.difficulty })),
    ...expandedQuestions,
  ],
};

export const levels = {
  1: { title: 'Easy', minutes: 3, description: 'Start with the fundamentals. Build confidence one problem at a time.' },
  2: { title: 'Medium', minutes: 6, description: 'Combine familiar concepts and strengthen your problem-solving skills.' },
  3: { title: 'Hard', minutes: 10, description: 'Work through multi-step problems and solve independently.' },
} as const;

export const difficultyLevels = [1, 2, 3] as const;
const expandedIds = new Set(expandedQuestions.map(question => question.id));
function compareLearningOrder(a: Question, b: Question) {
  return a.difficulty - b.difficulty || a.unitId.localeCompare(b.unitId) ||
    Number(expandedIds.has(b.id)) - Number(expandedIds.has(a.id)) || a.number - b.number;
}
export const learningOrder = [...course.questions].sort(compareLearningOrder);
