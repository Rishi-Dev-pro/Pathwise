import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyRecord, freshProgress, parseProgress, storageKey, summarize, type AnswerCheck, type Progress, type RecordProgress } from '../lib/progress';
import { checkDraft, recordCompilerCheck, saveSolution } from '../lib/submission';
import type { CompilerResult } from '../features/compiler/types';
import type { Question } from '../data/questions/model';

function activityEvent() {
  const at = new Date().toISOString();
  return { id: crypto.randomUUID?.() ?? at + '-' + Math.random().toString(36).slice(2), at };
}

function useProgressState() {
  const [initial] = useState(() => {
    let raw: string | null;
    try {
      raw = localStorage.getItem(storageKey);
    } catch {
      return { value: freshProgress(), raw: undefined, protected: false, error: 'Browser storage is unavailable. Export an in-session backup before closing this page.' };
    }
    try {
      return { value: raw === null ? freshProgress() : parseProgress(raw), raw, protected: false, error: '' };
    } catch {
      return { value: freshProgress(), raw, protected: true, error: 'Saved progress could not be read. The existing data is protected. Import a valid backup or reset progress to restore saving.' };
    }
  });
  const [progress, setProgress] = useState(initial.value);
  const [storageError, setStorageError] = useState(initial.error);
  const current = useRef(initial.value);
  const protectBackup = useRef(initial.protected);
  const lastRaw = useRef(initial.raw);
  const unsaved = useRef(false);

  const update = useCallback((recipe: (value: Progress) => Progress, mode: 'draft' | 'save' | 'replace' = 'draft') => {
    let base = current.current;
    if (!unsaved.current && !protectBackup.current) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw !== lastRaw.current) {
          try {
            base = raw === null ? freshProgress() : parseProgress(raw);
          } catch {
            protectBackup.current = true;
            setStorageError('A saved copy could not be read. Import a valid backup or reset progress to restore saving.');
          }
        }
      } catch { /* The write below reports unavailable browser storage. */ }
    }
    const next = recipe(base);
    if (mode === 'save' && next === base) return false;
    if (next === current.current && !unsaved.current && mode === 'draft') return true;
    let saved = false;
    try {
      if (!protectBackup.current || mode === 'replace') {
        const raw = JSON.stringify(next);
        localStorage.setItem(storageKey, raw);
        lastRaw.current = raw;
        protectBackup.current = false;
        setStorageError('');
        saved = true;
      }
    } catch {
      setStorageError('This browser could not save progress. Export a backup before closing the page.');
    }
    if (mode !== 'draft' && !saved) return false;
    current.current = next;
    unsaved.current = !saved;
    setProgress(next);
    return saved;
  }, []);

  useEffect(() => {
    function onStorage(event: StorageEvent) {
      if (event.key !== storageKey || event.storageArea !== localStorage) return;
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw === lastRaw.current || unsaved.current) return;
        const next = raw === null ? freshProgress() : parseProgress(raw);
        lastRaw.current = raw;
        current.current = next;
        protectBackup.current = false;
        setProgress(next);
        setStorageError('');
      } catch {
        protectBackup.current = true;
        setStorageError('Progress from another tab could not be loaded.');
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const patchQuestion = useCallback((id: string, patch: Partial<Pick<RecordProgress, 'draft' | 'selectedVersion' | 'hintViewed' | 'explanationViewed' | 'bookmarked'>>) => {
    update(value => {
      const previous = value.questions[id] ?? emptyRecord;
      const updatedAt = new Date().toISOString();
      const changed = patch.draft !== undefined && previous.draft !== patch.draft;
      const draftEditedAt = changed ? updatedAt : previous.draftEditedAt ?? (previous.draft ? previous.updatedAt : '');
      const submittedAt = previous.submittedAt ?? (previous.lastAnswer ? previous.updatedAt : undefined);
      return { ...value, questions: { ...value.questions, [id]: { ...previous, ...patch, updatedAt, draftEditedAt, submittedAt, check: changed ? undefined : previous.check } } };
    });
  }, [update]);

  const visit = useCallback((question: Question) => {
    update(value => value.lastVisited?.questionId === question.id ? value : ({
      ...value, lastVisited: { questionId: question.id, unitId: question.unitId, at: new Date().toISOString() },
    }));
  }, [update]);

  const checkAnswer = (question: Question, answer: string) => update(value => checkDraft(value, question, answer, activityEvent()));
  const checkCode = (question: Question, source: string, revision: string | undefined, report: CompilerResult) =>
    update(value => recordCompilerCheck(value, question, source, revision, report, activityEvent()));
  const saveAnswer = (question: Question, check: AnswerCheck) => update(value => saveSolution(value, question, check, activityEvent()), 'save');
  const summary = useMemo(() => summarize(progress), [progress.activity]);
  return { progress, summary, update, patchQuestion, visit, checkAnswer, checkCode, saveAnswer, storageError };
}
const ProgressContext = createContext<ReturnType<typeof useProgressState> | null>(null);
export function ProgressProvider({ children }: { children: ReactNode }) {
  return <ProgressContext.Provider value={useProgressState()}>{children}</ProgressContext.Provider>;
}
export function useProgress() {
  const value = useContext(ProgressContext);
  if (!value) throw new Error('ProgressProvider is required');
  return value;
}
