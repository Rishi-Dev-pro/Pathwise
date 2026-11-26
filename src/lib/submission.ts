import type { Question } from '../data/questions/model.ts';
import { evaluate } from './evaluation.ts';
import { codeTests } from '../data/questions/code-tests.ts';
import type { CompilerResult } from '../features/compiler/types.ts';
import type { Activity, AnswerCheck, Outcome, Progress, RecordProgress, SavedSolution } from './progress.ts';

type EventDetails = Pick<Activity, 'id' | 'at'>;

function recordEvent(progress: Progress, question: Question, event: EventDetails, outcome: Outcome, changes: Partial<RecordProgress>) {
  return {
    ...progress,
    questions: { ...progress.questions, [question.id]: { ...progress.questions[question.id], ...changes, updatedAt: event.at } },
    activity: [...progress.activity, { ...event, questionId: question.id, outcome }],
  };
}

export function checkDraft(progress: Progress, question: Question, answer: string, event: EventDetails): Progress {
  const record = progress.questions[question.id];
  if (!answer.trim() || record?.draft !== answer || question.answer.type === 'code') return progress;
  const evaluation = evaluate(question.answer, answer);
  const state = evaluation ? 'passed' : 'failed';
  const outcome = evaluation ? 'passed' : 'incorrect';
  return recordEvent(progress, question, event, outcome, { check: { id: event.id, answer, state } });
}

export function recordCompilerCheck(progress: Progress, question: Question, source: string, revision: string | undefined, report: CompilerResult, event: EventDetails): Progress {
  const record = progress.questions[question.id];
  if (question.answer.type !== 'code' || !source.trim() || record?.draft !== source || record.draftEditedAt !== revision ||
      report.status === 'cancelled' || report.status === 'unavailable') return progress;
  const required = codeTests(question);
  const tests = report.tests;
  const passed = report.status === 'success' && required.length > 0 && tests?.length === required.length &&
    tests.every((test, index) => test.passed && test.name === required[index].name);
  return recordEvent(progress, question, event, passed ? 'passed' : 'incorrect', {
    check: { id: event.id, answer: source, state: passed ? 'compiler-passed' : 'failed' },
  });
}

export function saveSolution(progress: Progress, question: Question, expectedCheck: AnswerCheck, event: EventDetails): Progress {
  const record = progress.questions[question.id];
  const check = record?.check;
  if (!check || check.id !== expectedCheck.id || check.answer !== record.draft || !check.answer.trim()) return progress;
  const code = question.answer.type === 'code';
  if (code ? check.state !== 'compiler-passed' : check.state !== 'passed' || evaluate(question.answer, check.answer) !== true) return progress;
  if (!progress.activity.some(item => item.id === check.id && item.questionId === question.id &&
      item.outcome === 'passed')) return progress;
  const method = 'automatic';
  const solution: SavedSolution = { answer: check.answer, at: event.at, method };
  const changes = { solution, check: undefined };
  if (record.solution?.answer === solution.answer && record.solution.method === method) {
    return { ...progress, questions: { ...progress.questions, [question.id]: { ...record, ...changes, updatedAt: event.at } } };
  }
  return recordEvent(progress, question, event, 'solution-saved', changes);
}
