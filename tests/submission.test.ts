import assert from 'node:assert/strict';
import { test } from 'node:test';
import { course } from '../src/data/course.ts';
import { emptyRecord, freshProgress, mergeProgress, parseProgress, statusFor, summarize, type Progress } from '../src/lib/progress.ts';
import { checkDraft, recordCompilerCheck, saveSolution } from '../src/lib/submission.ts';

const code = course.questions[0];
const choice = course.questions[1];
const blank = course.questions[4];
const output = course.questions[7];
const event = (second: number) => ({ id: String(second), at: new Date(second * 1000).toISOString() });
const roundTrip = (value: Progress) => parseProgress(JSON.stringify(value));
function draft(progress: Progress, id: string, answer: string, second: number) {
  const at = event(second).at;
  return { ...progress, questions: { ...progress.questions, [id]: {
    ...emptyRecord, ...progress.questions[id], draft: answer, updatedAt: at, draftEditedAt: at, check: undefined,
  } } };
}

test('empty and incorrect answers cannot be saved, including after refresh', () => {
  const empty = draft(freshProgress(), choice.id, '  ', 1);
  assert.equal(checkDraft(empty, choice, '  ', event(2)), empty);
  const wrong = checkDraft(draft(empty, choice.id, 'BCPL', 2), choice, 'BCPL', event(3));
  const loaded = roundTrip(wrong);
  assert.equal(loaded.questions[choice.id].draft, 'BCPL');
  assert.equal(statusFor(summarize(loaded).get(choice.id)), 'needs-review');
  assert.equal(saveSolution(loaded, choice, loaded.questions[choice.id].check!, event(4)), loaded);
  assert.equal(summarize(loaded).get(choice.id)?.incorrect, 1);
});

test('each machine-graded answer type passes before it counts as solved', () => {
  for (const [question, answer] of [[choice, 'B'], [blank, ' char '], [output, '11   14\r\n']] as const) {
    const initial = draft(freshProgress(), question.id, answer, 1);
    const passed = roundTrip(checkDraft(initial, question, answer, event(2)));
    assert.equal(passed.questions[question.id].check?.state, 'passed', question.id);
    assert.equal(statusFor(summarize(passed).get(question.id)), 'attempted', question.id);
    const saved = roundTrip(saveSolution(passed, question, passed.questions[question.id].check!, event(3)));
    assert.equal(saved.questions[question.id].solution?.answer, answer, question.id);
    assert.equal(statusFor(summarize(saved).get(question.id)), 'solved', question.id);
    const again = checkDraft(saved, question, answer, event(4));
    const repeated = saveSolution(again, question, again.questions[question.id].check!, event(5));
    assert.equal(repeated.activity.filter(item => item.outcome === 'solution-saved').length, 1, question.id);
    assert.equal(summarize(repeated).get(question.id)?.attempts, 2, question.id);
  }
});

test('editing a passing draft invalidates save, including after reload or backup merge', () => {
  const initial = draft(freshProgress(), choice.id, 'BCPL', 1);
  const failed = checkDraft(initial, choice, 'BCPL', event(2));
  const passed = checkDraft(draft(failed, choice.id, 'B', 3), choice, 'B', event(4));
  const check = passed.questions[choice.id].check!;
  const edited = roundTrip(draft(passed, choice.id, 'BCPL', 5));
  assert.equal(saveSolution(edited, choice, check, event(6)), edited);
  assert.equal(mergeProgress(edited, passed).questions[choice.id].check, undefined);
  const editedBack = roundTrip(draft(edited, choice.id, 'B', 6));
  assert.equal(saveSolution(editedBack, choice, check, event(7)), editedBack);
  const stale = { ...edited, questions: { [choice.id]: { ...edited.questions[choice.id], check } } };
  assert.throws(() => roundTrip(stale), /invalid answer check/);
  const saved = saveSolution(passed, choice, check, event(5));
  const newerFailure = checkDraft(draft(saved, choice.id, 'BCPL', 6), choice, 'BCPL', event(7));
  assert.equal(roundTrip(newerFailure).questions[choice.id].solution?.answer, 'B');
  assert.equal(statusFor(summarize(newerFailure).get(choice.id)), 'solved');
});

test('only a complete compiler test report authorizes saving code', () => {
  const answer = code.codeVersions.standardC;
  const initial = draft(freshProgress(), code.id, answer, 1);
  const revision = initial.questions[code.id].draftEditedAt;
  assert.equal(checkDraft(initial, code, answer, event(2)), initial);
  const failed = roundTrip(recordCompilerCheck(initial, code, answer, revision, { status: 'success', diagnostics: '' }, event(3)));
  assert.equal(failed.questions[code.id].check?.state, 'failed');
  assert.equal(saveSolution(failed, code, failed.questions[code.id].check!, event(4)), failed);
  assert.equal(statusFor(summarize(failed).get(code.id)), 'needs-review');
  const report = { status: 'success', diagnostics: '', tests: [{ name: 'Example 1', passed: true }] } as const;
  const revised = draft(failed, code.id, answer, 4);
  assert.equal(recordCompilerCheck(revised, code, answer, revision, { ...report, tests: [...report.tests] }, event(5)), revised);
  const checked = recordCompilerCheck(failed, code, answer, revision, { ...report, tests: [...report.tests] }, event(5));
  assert.equal(statusFor(summarize(checked).get(code.id)), 'attempted');
  const saved = saveSolution(checked, code, checked.questions[code.id].check!, event(6));
  assert.equal(saved.questions[code.id].solution?.method, 'automatic');
  assert.equal(summarize(saved).get(code.id)?.automaticallySolved, true);
  assert.equal(statusFor(summarize(saved).get(code.id)), 'solved');
});

test('a backup with a stale pass reopens as a draft and keeps the saved solution', () => {
  const initial = draft(freshProgress(), choice.id, 'B', 1);
  const passed = checkDraft(initial, choice, 'B', event(2));
  const saved = saveSolution(passed, choice, passed.questions[choice.id].check!, event(3));
  const incomplete = {
    ...passed,
    activity: saved.activity.filter(item => item.outcome !== 'passed'),
    questions: { [choice.id]: { ...saved.questions[choice.id], check: passed.questions[choice.id].check } },
  };
  const recovered = roundTrip(incomplete);
  assert.equal(recovered.questions[choice.id].check, undefined);
  assert.equal(recovered.questions[choice.id].draft, 'B');
  assert.equal(recovered.questions[choice.id].solution?.answer, 'B');
  assert.equal(statusFor(summarize(recovered).get(choice.id)), 'solved');
});
