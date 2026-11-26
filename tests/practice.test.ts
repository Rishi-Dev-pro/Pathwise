import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course, learningOrder, levels } from '../src/data/course.ts';
import { codeTests } from '../src/data/questions/code-tests.ts';
import { evaluate } from '../src/lib/evaluation.ts';
import { emptyRecord, freshProgress, mergeProgress, parseProgress, statusFor, summarize } from '../src/lib/progress.ts';

test('the SEC101 bank preserves 85 IDs and adds exactly 50 Easy, 20 Medium, and 10 Hard exercises', () => {
  const matrix = [[29, 9, 1], [26, 11, 4], [11, 13, 8], [10, 15, 9], [6, 8, 5]];
  assert.equal(course.questions.length, 165);
  assert.equal(new Set(course.questions.map(q => q.id)).size, 165);
  assert.equal(new Set(course.questions.map(q => q.title)).size, 165);
  assert.equal(new Set(course.questions.map(q => q.description)).size, 165);
  assert.deepEqual(course.questions.map(q => q.id), Array.from({ length: 165 }, (_, i) => 'C-' + String(i + 1).padStart(3, '0')));
  const added = course.questions.slice(85);
  assert.deepEqual([1, 2, 3].map(level => added.filter(q => q.difficulty === level).length), [50, 20, 10]);
  assert.deepEqual([levels[1].title, levels[2].title, levels[3].title], ['Easy', 'Medium', 'Hard']);
  assert.deepEqual(learningOrder.slice(0, 3).map(q => q.id), ['C-086', 'C-087', 'C-088']);
  for (const [index, unit] of course.units.entries()) {
    const questions = course.questions.filter(q => q.unitId === unit.id);
    assert.deepEqual([1, 2, 3].map(level => questions.filter(q => q.difficulty === level).length), matrix[index]);
  }
  for (const q of course.questions) {
    assert.equal(q.language, course.language);
    for (const text of [q.title, q.topic, q.description, q.hint, q.explanation, q.codeVersions.standardC, q.codeVersions.devCpp, ...q.commonMistakes]) assert.ok(text.trim(), q.id);
    if (q.answer.type === 'mcq') assert.equal(q.answer.options.filter(option => evaluate(q.answer, option)).length, 1, q.id);
    if (q.answer.type === 'output') assert.ok(q.promptCode, q.id);
    if (q.answer.type === 'fill_blank') assert.ok(q.promptCode?.includes('___'), q.id);
    if (q.answer.type === 'code') assert.ok(codeTests(q).length && q.examples.length + Number(Boolean(q.outputDescription)), q.id);
  }
  for (const q of added) {
    assert.ok(q.learningObjective && q.inputDescription && q.outputDescription && q.examples.length, q.id);
    assert.equal(q.codeVersions.standardC, q.codeVersions.devCpp, q.id);
    if (q.answer.type === 'code') assert.ok(codeTests(q).length >= 3, q.id);
  }
});

test('output checks preserve distinct lines and values', () => {
  const answer = { type: 'output' as const, expected: '1 2\n3' };
  assert.equal(evaluate(answer, ' 1   2 \r\n 3\r\n'), true);
  assert.equal(evaluate(answer, '1 2 3'), false);
  assert.equal(evaluate(answer, '1 2\n\n3'), false);
  assert.equal(evaluate(answer, '1 2\n4'), false);
  assert.equal(evaluate({ type: 'output', expected: 'Studio L' }, ' Studio  L '), false);
  assert.equal(evaluate({ type: 'output', expected: '' }, '\n'), true);
  assert.equal(evaluate({ type: 'output', expected: '' }, '0'), false);
});

test('existing progress remains keyed to the same question even when its difficulty changes', () => {
  const before = freshProgress();
  const questionId = 'C-027';
  const at = '2026-11-26T10:00:00.000Z';
  before.theme = 'dark';
  before.lastVisited = { questionId, unitId: 'unit-2', at };
  before.questions[questionId] = {
    ...emptyRecord, bookmarked: true, hintViewed: true, lastAnswer: 'saved answer', draft: 'current draft',
    updatedAt: at, submittedAt: at, draftEditedAt: at,
  };
  before.activity.push(
    { id: 'legacy-attempt', at, questionId, outcome: 'saved' },
    { id: 'legacy-completion', at, questionId, outcome: 'self-assessed' },
  );

  const restored = parseProgress(JSON.stringify({ ...before, version: 1 }));
  const original = course.questions.find(question => question.id === questionId);
  assert.equal(original?.title, 'Prime or composite');
  assert.equal(original?.difficulty, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), before);
  assert.equal(statusFor(summarize(restored).get(questionId)), 'solved');
  assert.equal(statusFor(summarize(restored).get('C-086')), 'not-started');
});

test('fill-in checks allow harmless formatting without merging C tokens', () => {
  const release = course.questions.find(q => q.id === 'C-064')!.answer;
  assert.equal(evaluate(release, 'free ( value );'), true);
  assert.equal(evaluate({ type: 'fill_blank', accepted: ['a <= b'] }, 'a < = b'), false);
  assert.equal(evaluate(course.questions.find(q => q.id === 'C-005')!.answer, 'char;'), false);
  assert.equal(evaluate(course.questions.find(q => q.id === 'C-073')!.answer, 'file'), false);
  for (const [id, correct, incorrect] of [
    ['C-006', ' "%d" ', '% d'],
    ['C-086', ' \\n ', '\\ n'],
    ['C-087', '\\"', '\\ "'],
    ['C-089', '%%', '% %'],
    ['C-093', '%.1f', '% .1f'],
  ]) {
    const answer = course.questions.find(q => q.id === id)!.answer;
    assert.equal(evaluate(answer, correct), true, id);
    assert.equal(evaluate(answer, incorrect), false, id);
  }
  assert.equal(evaluate({ type: 'code' }, 'some code'), null);
});

test('backup validation and merge preserve drafts, bookmarks, and activity across imports', () => {
  const first = freshProgress();
  const second = freshProgress();
  const at = '2026-11-26T10:00:00.000Z';
  first.questions['C-001'] = { ...emptyRecord, bookmarked: true, draft: 'draft', updatedAt: at };
  second.questions['C-001'] = { ...emptyRecord, explanationViewed: true, draft: 'newer draft', updatedAt: '2026-11-26T11:00:00.000Z' };
  first.activity.push({ id: 'a', at, questionId: 'C-001', outcome: 'saved' });
  second.activity.push(first.activity[0], { id: 'b', at, questionId: 'C-001', outcome: 'self-assessed' });
  const legacy = parseProgress(JSON.stringify({ ...second, version: 1 }));
  assert.equal(legacy.version, 2);
  const merged = mergeProgress(first, legacy);
  assert.equal(merged.questions['C-001'].draft, 'newer draft');
  assert.equal(merged.questions['C-001'].bookmarked, true);
  assert.equal(merged.questions['C-001'].explanationViewed, true);
  assert.equal(merged.activity.length, 2);
  assert.equal(summarize(merged).get('C-001')?.attempts, 1);
  assert.equal(statusFor(summarize(merged).get('C-001')), 'solved');
  assert.throws(() => parseProgress('{'));
  assert.throws(() => parseProgress(JSON.stringify({ ...first, version: 3 })));
  assert.throws(() => parseProgress(JSON.stringify({ ...first, questions: { 'C-001': null } })));
});

test('incorrect attempts are tracked and a solved question stays complete', () => {
  const p = freshProgress();
  p.activity.push({ id: 'a', at: '2026-11-26T10:01:00Z', questionId: 'C-002', outcome: 'incorrect' });
  assert.equal(statusFor(summarize(p).get('C-002')), 'needs-review');
  p.activity.push({ id: 'b', at: '2026-11-26T10:02:00Z', questionId: 'C-002', outcome: 'correct' });
  p.activity.push({ id: 'c', at: '2026-11-26T10:03:00Z', questionId: 'C-002', outcome: 'incorrect' });
  const summary = summarize(p).get('C-002');
  assert.equal(statusFor(summary), 'solved');
  assert.equal(summary?.incorrect, 2);
  assert.equal(summary?.correct, 1);
});

test('draft edits and submissions merge independently from bookmark and hint activity', () => {
  const browser = freshProgress();
  const backup = freshProgress();
  const firstEdit = '2026-11-26T09:00:00.000Z';
  const submission = '2026-11-26T10:00:00.000Z';
  const laterEdit = '2026-11-26T11:00:00.000Z';
  const bookmark = '2026-11-26T12:00:00.000Z';
  browser.questions['C-001'] = {
    ...emptyRecord, bookmarked: true, updatedAt: bookmark, draft: 'old draft', draftEditedAt: firstEdit,
    lastAnswer: 'submitted answer', submittedAt: submission,
  };
  backup.questions['C-001'] = {
    ...emptyRecord, hintViewed: true, updatedAt: laterEdit, draft: '', draftEditedAt: laterEdit,
  };
  const merged = parseProgress(JSON.stringify(mergeProgress(browser, backup)));
  assert.equal(merged.questions['C-001'].draft, '');
  assert.equal(merged.questions['C-001'].draftEditedAt, laterEdit);
  assert.equal(merged.questions['C-001'].lastAnswer, 'submitted answer');
  assert.equal(merged.questions['C-001'].submittedAt, submission);
  assert.equal(merged.questions['C-001'].bookmarked, true);
});

test('backup parser rejects invalid timestamps, prototype names, and oversized drafts', () => {
  const at = '2026-11-26T10:00:00.000Z';
  const candidate = (id: string, fields: object) => JSON.stringify({
    ...freshProgress(), questions: { [id]: { ...emptyRecord, updatedAt: at, ...fields } },
  });
  assert.throws(() => parseProgress(candidate('C-001', { draftEditedAt: 'invalid' })));
  assert.throws(() => parseProgress(candidate('C-001', { draft: 'x'.repeat(50_001) })));
  assert.throws(() => parseProgress(candidate('__proto__', {})));
});

test('most recent submission is independent of self-assessment and input ordering', () => {
  const progress = freshProgress();
  progress.activity = [
    { id: 'c', at: '2026-11-26T10:03:00Z', questionId: 'C-001', outcome: 'self-assessed' },
    { id: 'b', at: '2026-11-26T10:02:00Z', questionId: 'C-001', outcome: 'saved' },
    { id: 'a', at: '2026-11-26T10:01:00Z', questionId: 'C-001', outcome: 'saved' },
  ];
  const summary = summarize(progress).get('C-001');
  assert.equal(summary?.attempts, 2);
  assert.equal(summary?.lastSubmission?.id, 'b');
  assert.equal(summary?.last.id, 'c');
  assert.equal(statusFor(summary), 'solved');
});
