import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Bookmark, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Clock3, Code2, Lightbulb, ListChecks, Save } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { course, levels } from '../data/course';
import type { CodeVersion, Question } from '../data/questions/model';
import { useProgress } from '../context/ProgressContext';
import { LevelLabel, Missing, questionPath, StatusLabel } from '../components/ui';
import { CodeBlock } from '../components/CodeBlock';
import { emptyRecord, maxAnswerLength, statusFor, type Outcome } from '../lib/progress';
import { evaluate } from '../lib/evaluation';

const feedback = {
  correct: { icon: CircleCheck, title: 'Correct answer', detail: 'Your answer matches the expected result.' },
  incorrect: { icon: CircleHelp, title: 'Try again', detail: 'Your answer doesn’t match yet. Try the hint or review the explanation.' },
  saved: { icon: Save, title: 'Answer saved', detail: 'Use the self-check below to compare your draft with the reference.' },
  'self-assessed': { icon: CircleCheck, title: 'Self-assessed as complete', detail: 'Your manual assessment is recorded in your progress.' },
};
const modeLabels = { code: 'Code writing', mcq: 'Multiple choice', output: 'Output prediction', fill_blank: 'Fill in the blank' };

export function Workspace() {
  const { id } = useParams();
  const q = course.questions.find(question => question.id === id);
  return q ? <Exercise key={q.id} q={q} /> : <Missing />;
}

function Exercise({ q }: { q: Question }) {
  const { progress, summary, patchQuestion, visit, submit, storageError } = useProgress();
  const { state } = useLocation();
  const navigate = useNavigate();
  const record = progress.questions[q.id] ?? emptyRecord;
  const result = summary.get(q.id);
  const status = statusFor(result);
  const lastOutcome = result?.last.outcome;
  const visibleFeedback = lastOutcome && record.draft === record.lastAnswer ? feedback[lastOutcome] : undefined;
  const [hint, setHint] = useState(false);
  const [reference, setReference] = useState(false);
  const [explanation, setExplanation] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const unit = course.units.find(u => u.id === q.unitId)!;
  const index = course.questions.indexOf(q);
  const previous = course.questions[index - 1];
  const next = course.questions[index + 1];
  const writing = q.answer.type === 'code';
  const comparable = writing && Boolean(record.draft.trim() && lastOutcome) && record.draft === record.lastAnswer;
  const submitted = Boolean(record.draft.trim()) && record.draft === record.lastAnswer && Boolean(lastOutcome);
  const returnTo = typeof state?.returnTo === 'string' && /^\/(?:practice|bookmarks)(?:\?|$)/.test(state.returnTo) ? state.returnTo : undefined;
  const returnState = returnTo ? { returnTo } : undefined;
  useEffect(() => visit(q), [q, visit]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!record.draft.trim() || (writing && submitted)) return;
    const result = evaluate(q.answer, record.draft);
    const outcome: Outcome = result === null ? 'saved' : result ? 'correct' : 'incorrect';
    submit(q.id, record.draft, outcome);
  }
  function setDraft(draft: string) {
    patchQuestion(q.id, { draft });
    setChecked([]);
  }
  const version = record.selectedVersion;
  return <>
    <div className="workspace-top">
      <Link to={returnTo ?? '/practice?unit=' + q.unitId} className="text-button"><ArrowLeft size={17} />{returnTo?.startsWith('/bookmarks') ? 'Back to bookmarks' : returnTo ? 'Back to results' : 'Back to unit'}</Link>
      <label className="select-wrap navigator"><span className="sr-only">Jump to question in this unit</span><select value={q.id} onChange={e => navigate(questionPath(e.target.value), { state: returnState })}>{course.questions.filter(x => x.unitId === q.unitId).map(x => <option key={x.id} value={x.id}>{x.id} · {x.title}</option>)}</select><ChevronDown size={15} /></label>
    </div>
    <header className="page-heading workspace-heading">
      <div className="workspace-title-line"><p className="eyebrow"><span /> UNIT {unit.roman} · {unit.shortTitle}</p><button className={'button secondary ' + (record.bookmarked ? 'marked' : '')} aria-pressed={record.bookmarked} onClick={() => patchQuestion(q.id, { bookmarked: !record.bookmarked })}><Bookmark size={16} fill={record.bookmarked ? 'currentColor' : 'none'} />{record.bookmarked ? 'Bookmarked' : 'Bookmark'}</button></div>
      <h1>{q.title}</h1>
      <div className="workspace-meta"><span className="question-number">{q.id}</span><LevelLabel level={q.difficulty} /><StatusLabel status={status} /><span className="minutes"><Clock3 size={15} />{levels[q.difficulty].minutes} min</span></div>
    </header>
    <div className="workspace-grid">
      <section className="card workspace-panel" aria-labelledby="problem-title"><div className="panel-heading"><Code2 size={20} /><h2 id="problem-title">Problem</h2></div>
        <p className="topic-line">{q.topic}</p><p>{q.description}</p>
        {(q.inputDescription || q.outputDescription) && <dl className="specs">{q.inputDescription && <><dt>Input</dt><dd>{q.inputDescription}</dd></>}{q.outputDescription && <><dt>Output</dt><dd>{q.outputDescription}</dd></>}</dl>}
        {q.promptCode && <CodeBlock code={q.promptCode} label="Exercise snippet" />}
        {q.examples.length > 0 && <div className="examples"><h3>Examples</h3>{q.examples.map((example, i) => <div className="example" key={i}>
          {example.input !== undefined && <div><strong>Input</strong><pre>{example.input || '∅'}</pre></div>}<div><strong>Expected output</strong><pre>{example.output || '∅ (no output)'}</pre></div>{example.explanation && <p>{example.explanation}</p>}
        </div>)}</div>}
        <div className="hint-block"><button className="text-button" aria-expanded={hint} aria-controls="hint-copy" onClick={() => { if (!hint) patchQuestion(q.id, { hintViewed: true }); setHint(!hint); }}><Lightbulb size={18} />{hint ? 'Hide hint' : 'Show hint'}</button><p hidden={!hint} id="hint-copy">{q.hint}</p></div>
      </section>
      <section className="card workspace-panel answer-panel" aria-labelledby="answer-title"><div className="panel-heading"><ListChecks size={20} /><h2 id="answer-title">Your answer</h2></div>
        <div className="answer-mode">{modeLabels[q.answer.type]} <span>·</span> {writing ? 'Manual self-check' : 'Automatically checked'}</div>
        <form onSubmit={onSubmit} className="answer-form">
          {q.answer.type === 'mcq' ? <fieldset><legend className="sr-only">Choose one answer</legend>{q.answer.options.map(option => <label className={'option ' + (record.draft === option ? 'chosen' : '')} key={option}><input name="choice" type="radio" checked={record.draft === option} onChange={() => setDraft(option)} />{option}</label>)}</fieldset>
            : q.answer.type === 'fill_blank' ? <label className="answer-field">Enter the missing part<input value={record.draft} onChange={e => setDraft(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="none" maxLength={2000} /></label>
            : <label className="answer-field">{writing ? 'C code draft' : 'Enter the expected output'}<textarea rows={writing ? 9 : 4} value={record.draft} onChange={e => setDraft(e.target.value)} spellCheck={false} autoCorrect="off" autoCapitalize="none" wrap={writing ? 'off' : 'soft'} maxLength={maxAnswerLength} aria-describedby={writing ? 'draft-status' : undefined} placeholder={writing ? '#include <stdio.h>' : 'Enter one line per output line'} /></label>}
          {writing && <small className="muted" id="draft-status">{storageError ? 'Draft is held in this session. Export from Settings to keep it.' : 'Drafts save as you type. Save an answer to start the manual self-check.'}</small>}
          <button className="button primary" disabled={!record.draft.trim() || (writing && submitted)} type="submit">{writing ? 'Save answer' : 'Check answer'}</button>
        </form>
        {visibleFeedback && lastOutcome && <div className={'feedback ' + lastOutcome} role="status"><visibleFeedback.icon size={20} /><div><strong>{lastOutcome === 'saved' && storageError ? 'Answer held in this session' : visibleFeedback.title}</strong><p>{visibleFeedback.detail}</p></div></div>}
        {q.answer.type === 'code' && comparable && <fieldset className="self-check"><legend>Self-check</legend>{q.answer.checks.map(check => <label key={check}><input type="checkbox" checked={checked.includes(check)} onChange={e => setChecked(e.target.checked ? [...checked, check] : checked.filter(item => item !== check))} />{check}</label>)}
          <button className="button secondary" type="button" disabled={checked.length !== q.answer.checks.length || lastOutcome === 'self-assessed'} onClick={() => submit(q.id, record.draft, 'self-assessed')}>Mark self-assessed complete</button>
        </fieldset>}
        <div className="reference">
          <div className="reference-title"><h3>Reference code</h3><button type="button" className="text-button" disabled={!result} aria-expanded={reference && Boolean(result)} aria-controls="reference-code" onClick={() => setReference(!reference)}>{reference ? 'Hide code' : 'Reveal code'}</button></div>
          <div className="segmented" role="group" aria-label="Code version">
            {(Object.keys(course.versions) as CodeVersion[]).map(key => <button key={key} type="button" aria-pressed={version === key} onClick={() => patchQuestion(q.id, { selectedVersion: key })}>{course.versions[key]}</button>)}
          </div>
          <div id="reference-code">{reference && result ? <><CodeBlock key={version} code={q.codeVersions[version]} label={course.versions[version]} copy /><p className="muted">{q.codeVersions.notes}</p></> : <p className="muted">{result ? 'Reveal the selected reference when you’re ready to compare.' : 'Submit an attempt to unlock the reference.'}</p>}</div>
        </div>
      </section>
    </div>
    <section className="card explanation-panel"><div className="reference-title"><h2>Solution explanation</h2><button type="button" className="text-button" disabled={!result} aria-expanded={explanation} onClick={() => { if (!explanation) patchQuestion(q.id, { explanationViewed: true }); setExplanation(!explanation); }}>{explanation ? 'Hide explanation' : 'Reveal explanation'}</button></div>
      {explanation && result ? <><p>{q.explanation}</p><h3>Common mistake</h3><ul>{q.commonMistakes.map(mistake => <li key={mistake}>{mistake}</li>)}</ul></> : <p className="muted">{result ? 'Review the reasoning and common mistakes whenever you’re ready.' : 'Available after your first attempt.'}</p>}
    </section>
    <nav className="workspace-bottom" aria-label="Adjacent questions">{previous ? <Link className="button secondary" to={questionPath(previous.id)} state={returnState}><ChevronLeft size={17} />Previous question</Link> : <span />}{next && <Link className="button primary" to={questionPath(next.id)} state={returnState}>Next question<ChevronRight size={17} /></Link>}</nav>
  </>;
}
