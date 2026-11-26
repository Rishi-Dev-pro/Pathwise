import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Bookmark, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Clock3, Code2, Lightbulb, ListChecks } from 'lucide-react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { course, learningOrder, levels } from '../data/course';
import type { CodeVersion, Question } from '../data/questions/model';
import { useProgress } from '../context/ProgressContext';
import { LevelLabel, Missing, questionPath, StatusLabel } from '../components/ui';
import { CodeBlock } from '../components/CodeBlock';
import { emptyRecord, maxAnswerLength, statusFor } from '../lib/progress';
import { codeTests } from '../data/questions/code-tests';
import { runJob } from '../features/compiler/service';
import { Console } from '../features/compiler/Console';
import type { CompilerPhase, CompilerResult } from '../features/compiler/types';

const Editor = lazy(() => import('../features/compiler/Editor'));
const phaseText = { loading: 'Preparing your C environment…', compiling: 'C environment ready. Compiling…', running: 'Running program…', testing: 'Running test cases…' };
const improvement = {
  mcq: 'Review the prompt and choose another option.',
  output: 'Recheck the values, their order, and the number of output lines.',
  fill_blank: 'Check the C keyword, operator, or expression requested by the prompt.',
};
const modeLabels = { code: 'Code writing', mcq: 'Multiple choice', output: 'Output prediction', fill_blank: 'Fill in the blank' };

export function Workspace() {
  const { id } = useParams();
  const q = course.questions.find(question => question.id === id);
  return q ? <Exercise key={q.id} q={q} /> : <Missing />;
}

function Exercise({ q }: { q: Question }) {
  const { progress, summary, patchQuestion, visit, checkAnswer, checkCode, saveAnswer, storageError } = useProgress();
  const { state } = useLocation();
  const navigate = useNavigate();
  const record = progress.questions[q.id] ?? emptyRecord;
  const result = summary.get(q.id);
  const status = statusFor(result);
  const check = record.check?.answer === record.draft ? record.check : undefined;
  const legacyOutcome = result?.last.outcome;
  const legacySaved = Boolean(record.lastAnswer && record.draft === record.lastAnswer && (legacyOutcome === 'correct' || legacyOutcome === 'self-assessed'));
  const saved = record.solution?.answer === record.draft || legacySaved;
  const phase = check?.state ?? (saved ? 'saved' : 'draft');
  const [hint, setHint] = useState(false);
  const [reference, setReference] = useState(false);
  const [explanation, setExplanation] = useState(false);
  const [stdin, setStdin] = useState('');
  const [consoleResult, setConsoleResult] = useState<CompilerResult>();
  const [compilerPhase, setCompilerPhase] = useState<CompilerPhase>();
  const active = useRef<AbortController | undefined>(undefined);
  const [saveError, setSaveError] = useState('');
  const unit = course.units.find(u => u.id === q.unitId)!;
  const recommendedOrder = state?.recommendedOrder === true;
  const learningLevel = recommendedOrder && state?.learningLevel === q.difficulty ? q.difficulty : undefined;
  const orderedQuestions = recommendedOrder ? learningOrder : course.questions;
  const sequence = learningLevel ? orderedQuestions.filter(item => item.difficulty === learningLevel) : orderedQuestions;
  const index = sequence.indexOf(q);
  const previous = sequence[index - 1];
  const next = sequence[index + 1];
  const writing = q.answer.type === 'code';
  const failed = phase === 'failed';
  const canSave = writing ? phase === 'compiler-passed' && !compilerPhase : phase === 'passed';
  const manualSaved = record.solution ? record.solution.method === 'manual' : legacyOutcome === 'self-assessed';
  const returnTo = typeof state?.returnTo === 'string' && /^\/(?:practice|bookmarks)(?:\?|$)/.test(state.returnTo) ? state.returnTo : undefined;
  const returnState = returnTo || recommendedOrder ? { returnTo, learningLevel, recommendedOrder } : undefined;
  useEffect(() => visit(q), [q, visit]);
  useEffect(() => () => {
    const running = active.current;
    active.current = undefined;
    running?.abort();
  }, []);

  async function compile(checking: boolean) {
    const source = record.draft;
    if (!source.trim() || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setConsoleResult(undefined);
    setSaveError('');
    const tests = codeTests(q);
    const report = await runJob({
      source, stdin, tests: checking ? tests : undefined, files: checking ? undefined : tests[0]?.files,
    }, setCompilerPhase, controller.signal);
    if (active.current !== controller) return;
    active.current = undefined;
    setCompilerPhase(undefined);
    setConsoleResult(report);
    if (checking) checkCode(q, source, record.draftEditedAt, report);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!record.draft.trim()) return;
    setSaveError('');
    if (writing) void compile(true);
    else checkAnswer(q, record.draft);
  }
  function setDraft(draft: string) {
    if (writing) {
      active.current?.abort();
      active.current = undefined;
      setCompilerPhase(undefined);
      setConsoleResult(undefined);
    }
    patchQuestion(q.id, { draft });
    setSaveError('');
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
        {q.learningObjective !== 'Practise ' + q.topic + '.' && <p className="learning-goal"><strong>Learning goal</strong> {q.learningObjective}</p>}
        {(q.inputDescription || q.outputDescription) && <dl className="specs">{q.inputDescription && <><dt>Input</dt><dd>{q.inputDescription}</dd></>}{q.outputDescription && <><dt>Output</dt><dd>{q.outputDescription}</dd></>}</dl>}
        {q.promptCode && <CodeBlock code={q.promptCode} label="Exercise snippet" />}
        {q.examples.length > 0 && <div className="examples"><h3>Examples</h3>{q.examples.map((example, i) => <div className="example" key={i}>
          {example.input !== undefined && <div><strong>Input</strong><pre>{example.input || '∅'}</pre></div>}<div><strong>Expected output</strong><pre>{example.output || '∅ (no output)'}</pre></div>{example.explanation && <p>{example.explanation}</p>}
        </div>)}</div>}
        <div className="hint-block"><button className="text-button" aria-expanded={hint} aria-controls="hint-copy" onClick={() => { if (!hint) patchQuestion(q.id, { hintViewed: true }); setHint(!hint); }}><Lightbulb size={18} />{hint ? 'Hide hint' : 'Show hint'}</button><p hidden={!hint} id="hint-copy">{q.hint}</p></div>
      </section>
      <section className="card workspace-panel answer-panel" aria-labelledby="answer-title"><div className="panel-heading"><ListChecks size={20} /><h2 id="answer-title">Your answer</h2></div>
        <div className="answer-mode">{modeLabels[q.answer.type]} <span>·</span> {writing ? 'Browser C compiler' : 'Automatic validation'}</div>
        <form onSubmit={onSubmit} className="answer-form">
          {q.answer.type === 'mcq' ? <fieldset><legend className="sr-only">Choose one answer</legend>{q.answer.options.map(option => <label className={'option ' + (record.draft === option ? 'chosen' : '')} key={option}><input name="choice" type="radio" checked={record.draft === option} onChange={() => setDraft(option)} />{option}</label>)}</fieldset>
            : q.answer.type === 'fill_blank' ? <label className="answer-field">Enter the missing part<input value={record.draft} onChange={e => setDraft(e.target.value)} spellCheck={false} autoComplete="off" autoCapitalize="none" maxLength={2000} /></label>
            : writing ? <Suspense fallback={<p className="muted">Loading editor…</p>}><Editor value={record.draft} onChange={setDraft} limit={maxAnswerLength} /></Suspense>
            : <label className="answer-field">Enter the expected output<textarea rows={4} value={record.draft} onChange={e => setDraft(e.target.value)} spellCheck={false} autoCorrect="off" autoCapitalize="none" maxLength={maxAnswerLength} placeholder="Enter one line per output line" /></label>}
          <small className="muted" id="draft-status">{storageError ? 'Draft held in this session.' : record.draft ? 'Draft saved' : 'Drafts save automatically.'}</small>
          <div className="execution-controls">
            {writing && <button className="button secondary" disabled={!record.draft.trim() || Boolean(compilerPhase)} type="button" onClick={() => void compile(false)}>Run Code</button>}
            <button className="button primary" disabled={!record.draft.trim() || Boolean(compilerPhase)} type="submit">Check Answer</button>
            {compilerPhase && <button className="button secondary" type="button" onClick={() => active.current?.abort()}>Stop</button>}
          </div>
          {writing && <label className="answer-field stdin-field">Program Input (stdin)<small className="muted">Enter values your program reads with scanf or similar functions.</small><textarea rows={2} value={stdin} onChange={event => setStdin(event.target.value)} spellCheck={false} maxLength={8192} /></label>}
        </form>
        {compilerPhase && <p className="notice" role="status">{phaseText[compilerPhase]}</p>}
        {writing && <Console result={consoleResult} />}
        {failed && <div className="feedback incorrect" role="status"><CircleHelp size={20} /><div><strong>{writing ? 'Not quite — try again.' : 'Try again'}</strong><p>{q.answer.type === 'code' ? 'Review the console, edit your code, and check it again.' : improvement[q.answer.type]}</p></div></div>}
        {canSave && check && <div className="feedback" role="status"><CircleCheck size={20} /><div><strong>{writing ? 'Excellent! All tests passed.' : 'Excellent! Your answer meets the requirements.'}</strong><p>Save this checked answer to mark the question solved.</p></div></div>}
        {canSave && check && <button className="button secondary" type="button" onClick={() => {
          if (!saveAnswer(q, check)) setSaveError('This answer could not be saved. Check the current draft again or resolve any browser storage warning.');
        }}>Save Answer</button>}
        {saveError && <p className="notice warning" role="status">{saveError}</p>}
        {phase === 'saved' && <div className="feedback" role="status"><CircleCheck size={20} /><strong>{manualSaved ? 'Answer saved after manual review' : 'Answer saved'}</strong></div>}
        {record.solution && record.solution.answer !== record.draft && <details className="reference"><summary>View saved {record.solution.method === 'manual' ? 'manually reviewed ' : ''}answer</summary><CodeBlock code={record.solution.answer} label="Saved answer" copy /></details>}
        {!record.solution && record.lastAnswer && record.lastAnswer !== record.draft && <details className="reference"><summary>View previous submission</summary><CodeBlock code={record.lastAnswer} label="Previous submission" copy /></details>}
        <div className="reference">
          <div className="reference-title"><h3>Reference code</h3><button type="button" className="text-button" disabled={!result} aria-expanded={reference && Boolean(result)} aria-controls="reference-code" onClick={() => setReference(!reference)}>{reference ? 'Hide code' : 'Reveal code'}</button></div>
          <div className="segmented" role="group" aria-label="Code version">
            {(Object.keys(course.versions) as CodeVersion[]).map(key => <button key={key} type="button" aria-pressed={version === key} onClick={() => patchQuestion(q.id, { selectedVersion: key })}>{course.versions[key]}</button>)}
          </div>
          <div id="reference-code">{reference && result ? <><CodeBlock key={version} code={q.codeVersions[version]} label={course.versions[version]} copy /><p className="muted">{q.codeVersions.notes}</p>{writing && <p className="muted">The browser compiler targets portable C17. Legacy headers such as <code>conio.h</code> are unavailable.</p>}</> : <p className="muted">{result ? 'Reveal the selected reference when you’re ready to compare.' : 'Submit an attempt to unlock the reference.'}</p>}</div>
        </div>
      </section>
    </div>
    <section className="card explanation-panel"><div className="reference-title"><h2>Solution explanation</h2><button type="button" className="text-button" disabled={!result} aria-expanded={explanation} onClick={() => { if (!explanation) patchQuestion(q.id, { explanationViewed: true }); setExplanation(!explanation); }}>{explanation ? 'Hide explanation' : 'Reveal explanation'}</button></div>
      {explanation && result ? <><p>{q.explanation}</p><h3>Common mistake</h3><ul>{q.commonMistakes.map(mistake => <li key={mistake}>{mistake}</li>)}</ul></> : <p className="muted">{result ? 'Review the reasoning and common mistakes whenever you’re ready.' : 'Available after your first attempt.'}</p>}
    </section>
    <nav className="workspace-bottom" aria-label="Adjacent questions">{previous ? <Link className="button secondary" to={questionPath(previous.id)} state={returnState}><ChevronLeft size={17} />Previous question</Link> : <span />}{next && <Link className="button primary" to={questionPath(next.id)} state={returnState}>Next question<ChevronRight size={17} /></Link>}</nav>
  </>;
}
