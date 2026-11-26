import type { CodeVersion } from '../data/questions/model.ts';

// Keep the original key so browsers upgrade in place.
export const storageKey = 'practice-studio.progress';
export const maxAnswerLength = 50_000;
export const maxBackupBytes = 16 * 1024 * 1024;
export const statuses = ['not-started', 'attempted', 'solved', 'needs-review'] as const;
export type Status = typeof statuses[number];
export type Theme = 'system' | 'light' | 'dark';
export type Outcome = 'correct' | 'incorrect' | 'saved' | 'self-assessed';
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
  last: Activity;
  lastSubmission?: Activity;
}
export interface Progress {
  version: 1;
  questions: Record<string, RecordProgress>;
  activity: Activity[];
  lastVisited?: { questionId: string; unitId: string; at: string };
  theme: Theme;
}
export const emptyRecord: RecordProgress = {
  draft: '', lastAnswer: '', selectedVersion: 'standardC', hintViewed: false,
  explanationViewed: false, bookmarked: false, updatedAt: '',
};
export const freshProgress = (): Progress => ({ version: 1, questions: {}, activity: [], theme: 'system' });
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const validDate = (value: unknown): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value));
const validId = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z][A-Za-z0-9-]{0,63}$/.test(value) && !Object.hasOwn(Object.prototype, value);

export function parseProgress(raw: string): Progress {
  const candidate: unknown = JSON.parse(raw);
  if (!object(candidate) || candidate.version !== 1 || !object(candidate.questions) || !Array.isArray(candidate.activity)) {
    throw new Error('Choose a valid version 1 Pathwise progress backup.');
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
    questions[id] = {
      draft: item.draft, lastAnswer: item.lastAnswer, selectedVersion: item.selectedVersion,
      hintViewed: item.hintViewed, explanationViewed: item.explanationViewed,
      bookmarked: item.bookmarked, updatedAt: item.updatedAt,
      draftEditedAt: item.draftEditedAt, submittedAt: item.submittedAt,
    };
  }
  const activity: Activity[] = [];
  const seen = new Set<string>();
  for (const item of candidate.activity) {
    if (!object(item) || typeof item.id !== 'string' || !item.id || item.id.length > 128 || !validId(item.questionId) || !validDate(item.at) ||
        !['correct', 'incorrect', 'saved', 'self-assessed'].includes(item.outcome as string) || seen.has(item.id)) {
      throw new Error('The backup contains invalid practice activity.');
    }
    seen.add(item.id);
    activity.push({ id: item.id, at: item.at, questionId: item.questionId, outcome: item.outcome as Outcome });
  }
  const visit = candidate.lastVisited;
  let lastVisited: Progress['lastVisited'];
  if (visit !== undefined) {
    if (!object(visit) || !validId(visit.questionId) || !validId(visit.unitId) || !validDate(visit.at)) {
      throw new Error('The backup contains an invalid last visit.');
    }
    lastVisited = { questionId: visit.questionId, unitId: visit.unitId, at: visit.at };
  }
  return { version: 1, questions, activity, theme: candidate.theme as Theme, lastVisited };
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
    questions[id] = {
      ...newer,
      draft: draft.draft,
      draftEditedAt: draftTime(draft),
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

export function summarize(progress: Progress) {
  const byQuestion = new Map<string, QuestionSummary>();
  for (const event of progress.activity) {
    const record: QuestionSummary = byQuestion.get(event.questionId) ?? { attempts: 0, correct: 0, incorrect: 0, selfAssessed: false, last: event };
    if (event.outcome !== 'self-assessed') {
      record.attempts++;
      if (!record.lastSubmission || Date.parse(event.at) >= Date.parse(record.lastSubmission.at)) record.lastSubmission = event;
    }
    if (event.outcome === 'correct') record.correct++;
    if (event.outcome === 'incorrect') record.incorrect++;
    if (event.outcome === 'self-assessed') record.selfAssessed = true;
    if (Date.parse(event.at) >= Date.parse(record.last.at)) record.last = event;
    byQuestion.set(event.questionId, record);
  }
  return byQuestion;
}
export function statusFor(record: QuestionSummary | undefined): Status {
  if (!record) return 'not-started';
  if (record.correct || record.selfAssessed) return 'solved';
  return record.last.outcome === 'incorrect' ? 'needs-review' : 'attempted';
}
