import type { CodeVersion } from '../data/questions/model.ts';

// Keep the original key so browsers upgrade in place.
export const storageKey = 'practice-studio.progress';
export const maxAnswerLength = 50_000;
export const maxBackupBytes = 16 * 1024 * 1024;
export const statuses = ['not-started', 'attempted', 'solved', 'needs-review'] as const;
export type Status = typeof statuses[number];
export type Theme = 'system' | 'light' | 'dark';
const outcomes = ['correct', 'incorrect', 'saved', 'self-assessed', 'passed', 'review-started', 'review-failed', 'review-passed', 'solution-saved'] as const;
export type Outcome = typeof outcomes[number];
const checkStates = ['failed', 'passed', 'compiler-passed', 'review', 'review-failed', 'reviewed'] as const;
export type CheckState = typeof checkStates[number];
export interface AnswerCheck {
  id: string;
  answer: string;
  state: CheckState;
  unmetCriteria?: number[];
}
export interface SavedSolution {
  answer: string;
  at: string;
  method: 'automatic' | 'manual';
}
export interface RecordProgress {
  draft: string;
  lastAnswer: string;
  selectedVersion: CodeVersion;
  hintViewed: boolean;
  explanationViewed: boolean;
  bookmarked: boolean;
  updatedAt: string;
  draftEditedAt?: string;
  submittedAt?: string;
  check?: AnswerCheck;
  solution?: SavedSolution;
}
export interface Activity {
  id: string;
  questionId: string;
  at: string;
  outcome: Outcome;
}
interface QuestionSummary {
  attempts: number;
  correct: number;
  incorrect: number;
  selfAssessed: boolean;
  automaticallySolved: boolean;
  last: Activity;
  lastSubmission?: Activity;
}
export interface Progress {
  version: 2;
  questions: Record<string, RecordProgress>;
  activity: Activity[];
  lastVisited?: { questionId: string; unitId: string; at: string };
  theme: Theme;
}
export const emptyRecord: RecordProgress = {
  draft: '', lastAnswer: '', selectedVersion: 'standardC', hintViewed: false,
  explanationViewed: false, bookmarked: false, updatedAt: '',
};
export const freshProgress = (): Progress => ({ version: 2, questions: {}, activity: [], theme: 'system' });
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const validDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));
const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9-]{0,63}$/.test(value) && !Object.hasOwn(Object.prototype, value);
const validEventId = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 128;

export function parseProgress(raw: string): Progress {
  const candidate: unknown = JSON.parse(raw);
  if (!object(candidate) || (candidate.version !== 1 && candidate.version !== 2) || !object(candidate.questions) || !Array.isArray(candidate.activity)) {
    throw new Error('Choose a valid Pathwise progress backup.');
  }
  if (!['system', 'light', 'dark'].includes(candidate.theme as string)) throw new Error('The backup contains an invalid theme.');
  const questions: Progress['questions'] = {};
  for (const [id, item] of Object.entries(candidate.questions)) {
    if (!validId(id) || !object(item) || typeof item.draft !== 'string' || item.draft.length > maxAnswerLength ||
        typeof item.lastAnswer !== 'string' || item.lastAnswer.length > maxAnswerLength ||
        (item.draftEditedAt !== undefined && item.draftEditedAt !== '' && !validDate(item.draftEditedAt)) ||
        (item.submittedAt !== undefined && !validDate(item.submittedAt)) ||
        !validDate(item.updatedAt) || (item.selectedVersion !== 'standardC' && item.selectedVersion !== 'devCpp') ||
        typeof item.hintViewed !== 'boolean' || typeof item.explanationViewed !== 'boolean' || typeof item.bookmarked !== 'boolean') {
      throw new Error('The backup contains an invalid question record.');
    }
    const check = item.check;
    const solution = item.solution;
    if (check !== undefined && (!object(check) || !validEventId(check.id) || typeof check.answer !== 'string' ||
        !check.answer.trim() || check.answer !== item.draft || !checkStates.includes(check.state as CheckState) ||
        (check.unmetCriteria !== undefined && (!Array.isArray(check.unmetCriteria) || check.unmetCriteria.length > 64 ||
          !check.unmetCriteria.every(index => Number.isInteger(index) && index >= 0 && index < 64))))) {
      throw new Error('The backup contains an invalid answer check.');
    }
    if (solution !== undefined && (!object(solution) || typeof solution.answer !== 'string' ||
        !solution.answer.trim() || solution.answer.length > maxAnswerLength || !validDate(solution.at) ||
        (solution.method !== 'automatic' && solution.method !== 'manual'))) {
      throw new Error('The backup contains an invalid saved solution.');
    }
    questions[id] = {
      draft: item.draft, lastAnswer: item.lastAnswer, selectedVersion: item.selectedVersion,
      hintViewed: item.hintViewed, explanationViewed: item.explanationViewed,
      bookmarked: item.bookmarked, updatedAt: item.updatedAt,
      draftEditedAt: item.draftEditedAt, submittedAt: item.submittedAt,
      check: check as AnswerCheck | undefined, solution: solution as SavedSolution | undefined,
    };
  }
  const activity: Activity[] = [];
  const seen = new Set<string>();
  const passed = new Map<string, string>();
  for (const item of candidate.activity) {
    if (!object(item) || !validEventId(item.id) || !validId(item.questionId) || !validDate(item.at) ||
        !outcomes.includes(item.outcome as Outcome) || seen.has(item.id)) {
      throw new Error('The backup contains invalid practice activity.');
    }
    seen.add(item.id);
    activity.push({ id: item.id, at: item.at, questionId: item.questionId, outcome: item.outcome as Outcome });
    if (item.outcome === 'passed') passed.set(item.id, item.questionId);
  }
  for (const [id, record] of Object.entries(questions)) {
    const check = record.check;
    if (check && (check.state === 'passed' || check.state === 'compiler-passed') && passed.get(check.id) !== id) {
      record.check = undefined;
    }
  }
  const visit = candidate.lastVisited;
  let lastVisited: Progress['lastVisited'];
  if (visit !== undefined) {
    if (!object(visit) || !validId(visit.questionId) || !validId(visit.unitId) || !validDate(visit.at)) {
      throw new Error('The backup contains an invalid last visit.');
    }
    lastVisited = { questionId: visit.questionId, unitId: visit.unitId, at: visit.at };
  }
  return { version: 2, questions, activity, theme: candidate.theme as Theme, lastVisited };
}

function draftTime(record: RecordProgress) {
  // Old backups only recorded the time of the last question change.
  return record.draftEditedAt ?? (record.draft ? record.updatedAt : '');
}
const submissionTime = (record: RecordProgress) => record.submittedAt ?? (record.lastAnswer ? record.updatedAt : '');
const timestamp = (date: string) => date ? Date.parse(date) : -Infinity;

export function mergeProgress(current: Progress, incoming: Progress): Progress {
  const questions = { ...current.questions };
  for (const [id, saved] of Object.entries(incoming.questions)) {
    const existing = questions[id];
    if (!existing) {
      questions[id] = saved;
      continue;
    }
    const newer = Date.parse(saved.updatedAt) > Date.parse(existing.updatedAt) ? saved : existing;
    const draft = timestamp(draftTime(saved)) > timestamp(draftTime(existing)) ? saved : existing;
    const submission = timestamp(submissionTime(saved)) > timestamp(submissionTime(existing)) ? saved : existing;
    const solution = timestamp(saved.solution?.at ?? '') > timestamp(existing.solution?.at ?? '') ? saved.solution : existing.solution;
    questions[id] = {
      ...newer,
      draft: draft.draft,
      draftEditedAt: draftTime(draft),
      check: draft.check,
      solution,
      lastAnswer: submission.lastAnswer,
      submittedAt: submissionTime(submission) || undefined,
      hintViewed: existing.hintViewed || saved.hintViewed,
      explanationViewed: existing.explanationViewed || saved.explanationViewed,
      bookmarked: existing.bookmarked || saved.bookmarked,
    };
  }
  const activity = new Map(incoming.activity.map(item => [item.id, item]));
  current.activity.forEach(item => activity.set(item.id, item));
  const currentVisit = current.lastVisited;
  const incomingVisit = incoming.lastVisited;
  return {
    ...current, questions, activity: [...activity.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
    lastVisited: incomingVisit && (!currentVisit || Date.parse(incomingVisit.at) > Date.parse(currentVisit.at)) ? incomingVisit : currentVisit,
  };
}

export function countsAsAttempt(outcome: Outcome) {
  return outcome === 'correct' || outcome === 'incorrect' || outcome === 'saved' || outcome === 'passed' || outcome === 'review-started';
}

export function summarize(progress: Progress) {
  const byQuestion = new Map<string, QuestionSummary>();
  for (const event of progress.activity) {
    const record: QuestionSummary = byQuestion.get(event.questionId) ?? { attempts: 0, correct: 0, incorrect: 0, selfAssessed: false, automaticallySolved: false, last: event };
    if (countsAsAttempt(event.outcome)) {
      record.attempts++;
      if (!record.lastSubmission || Date.parse(event.at) >= Date.parse(record.lastSubmission.at)) record.lastSubmission = event;
    }
    if (event.outcome === 'correct' || event.outcome === 'passed') record.correct++;
    if (event.outcome === 'incorrect') record.incorrect++;
    if (event.outcome === 'self-assessed') record.selfAssessed = true;
    if (event.outcome === 'solution-saved' || event.outcome === 'correct') record.automaticallySolved = true;
    if (Date.parse(event.at) >= Date.parse(record.last.at)) record.last = event;
    byQuestion.set(event.questionId, record);
  }
  return byQuestion;
}
export function statusFor(record: QuestionSummary | undefined): Status {
  if (!record) return 'not-started';
  if (record.automaticallySolved || record.selfAssessed) return 'solved';
  return record.last.outcome === 'incorrect' || record.last.outcome === 'review-failed' ? 'needs-review' : 'attempted';
}
