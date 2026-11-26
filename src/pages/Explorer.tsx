import { Bookmark, ChevronDown, ChevronRight, Clock3, Search } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { course, levels } from '../data/course';
import { useProgress } from '../context/ProgressContext';
import { Empty, LevelLabel, questionPath, StatusLabel, statusNames } from '../components/ui';
import { statusFor, statuses } from '../lib/progress';

export function Explorer({ bookmarksOnly = false }: { bookmarksOnly?: boolean }) {
  const [params, setParams] = useSearchParams();
  const { pathname, search: query } = useLocation();
  const { progress, summary, patchQuestion } = useProgress();
  const search = params.get('q') ?? '';
  const unit = params.get('unit') ?? '';
  const level = params.get('level') ?? '';
  const status = params.get('status') ?? '';
  const topic = params.get('topic') ?? '';
  const sort = params.get('sort') ?? 'number';
  const topics = [...new Set(course.questions.filter(q => !unit || q.unitId === unit).map(q => q.topic))].sort();
  const filtered = course.questions.filter(q =>
    (!bookmarksOnly || progress.questions[q.id]?.bookmarked) &&
    (!unit || q.unitId === unit) &&
    (!topic || q.topic === topic) &&
    (!level || String(q.difficulty) === level) &&
    (!status || statusFor(summary.get(q.id)) === status) &&
    (q.title + ' ' + q.topic + ' ' + q.id).toLowerCase().includes(search.trim().toLowerCase()),
  ).sort((a, b) => (sort === 'difficulty' ? a.difficulty - b.difficulty : 0) || a.number - b.number);

  function change(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'unit') next.delete('topic');
    setParams(next, { replace: true });
  }
  function filter(label: string, key: string, value: string, choices: Array<{ value: string; label: string }>) {
    return <label className="select-wrap"><span className="sr-only">{label}</span><select value={value} onChange={event => change(key, event.target.value)}>{choices.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}</select><ChevronDown size={15} /></label>;
  }
  return <>
    <header className="page-heading"><p className="eyebrow"><span /> {course.syllabus}</p><h1>{bookmarksOnly ? 'Bookmarks' : 'Question Explorer'}</h1><p>{bookmarksOnly ? 'Exercises you’ve saved for another practice session.' : 'Find an exercise by unit, topic, level, or progress.'}</p></header>
    <section aria-label="Question filters" className="filter-panel">
      <label className="search"><Search size={19} /><span className="sr-only">Search questions</span><input value={search} onChange={event => change('q', event.target.value)} placeholder="Search questions, topics, or IDs…" type="search" /></label>
      <div className="filters">
        {filter('Unit', 'unit', unit, [{ value: '', label: 'All units' }, ...course.units.map(u => ({ value: u.id, label: 'Unit ' + u.roman + ' · ' + u.shortTitle }))])}
        {filter('Topic', 'topic', topic, [{ value: '', label: 'All topics' }, ...topics.map(t => ({ value: t, label: t }))])}
        {filter('Difficulty', 'level', level, [{ value: '', label: 'All levels' }, ...Object.entries(levels).map(([n, l]) => ({ value: n, label: l.title }))])}
        {filter('Status', 'status', status, [{ value: '', label: 'All statuses' }, ...statuses.map(s => ({ value: s, label: statusNames[s] }))])}
        {filter('Sort questions', 'sort', sort, [{ value: 'number', label: 'Sort by number' }, { value: 'difficulty', label: 'Sort by difficulty' }])}
      </div>
    </section>
    <div className="results-heading"><p role="status">{filtered.length} {filtered.length === 1 ? 'question' : 'questions'}</p>{params.size > 0 && <button className="text-button" onClick={() => setParams({}, { replace: true })}>Clear filters</button>}</div>
    {filtered.length ? <ul className="question-list">{filtered.map(q => {
      const bookmarked = Boolean(progress.questions[q.id]?.bookmarked);
      return <li key={q.id} className="question-row">
        <Link to={questionPath(q.id)} state={{ returnTo: pathname + query }} className="question-link"><span className="question-number">{q.id}</span><span className="question-title"><strong>{q.title}</strong><small>{q.topic}</small></span><LevelLabel level={q.difficulty} /><StatusLabel status={statusFor(summary.get(q.id))} /><span className="minutes"><Clock3 size={14} />{levels[q.difficulty].minutes} min</span><ChevronRight className="row-chevron" size={16} /></Link>
        <button className={'icon-button bookmark-button ' + (bookmarked ? 'marked' : '')} aria-pressed={bookmarked} aria-label={'Bookmark ' + q.title} onClick={() => patchQuestion(q.id, { bookmarked: !bookmarked })}><Bookmark fill={bookmarked ? 'currentColor' : 'none'} size={17} /></button>
      </li>;
    })}</ul> : <div className="card"><Empty title={bookmarksOnly && !params.size ? 'No bookmarks yet' : 'No matching questions'} action={bookmarksOnly && !params.size ? <Link className="button primary" to="/practice">Browse questions</Link> : <button className="button secondary" onClick={() => setParams({})}>Clear filters</button>}>{bookmarksOnly && !params.size ? 'Use the bookmark button to save an exercise here.' : 'Try a different search or change the filters.'}</Empty></div>}
  </>;
}
