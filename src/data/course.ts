import type { Course } from './questions/model.ts';
import { unit1 } from './questions/unit-1.ts';
import { unit2 } from './questions/unit-2.ts';
import { unit3 } from './questions/unit-3.ts';
import { unit4 } from './questions/unit-4.ts';
import { unit5 } from './questions/unit-5.ts';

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
  questions: [...unit1, ...unit2, ...unit3, ...unit4, ...unit5],
};

export const levels = {
  1: { title: 'Foundation', minutes: 3 },
  2: { title: 'Logic Builder', minutes: 6 },
  3: { title: 'Challenge', minutes: 10 },
} as const;
