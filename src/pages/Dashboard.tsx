import { ArrowUpRight, BookOpen, ChevronRight, CircleCheck, Code2, ListChecks, Play, Target, Terminal, Clock3, Activity, Layers3 } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { course, difficultyLevels, learningOrder, levels } from '../data/course';
import { useProgress } from '../context/ProgressContext';
import { Bar, Empty, LevelLabel, questionPath, StatusLabel, UnitIcon } from '../components/ui';
import { statusFor, type Activity as Event } from '../lib/progress';

export function UnitPath({ full = false }: { full?: boolean }) {
  const { summary } = useProgress();
  return <div className="path-list">
    {course.units.map(unit => {
      const questions = course.questions.filter(question => question.unitId === unit.id);
      const complete = questions.filter(question => statusFor(summary.get(question.id)) === 'solved').length;
      const percent = Math.round(complete / questions.length * 100);
      return <Link key={unit.id} className="path-row" to={'/practice?unit=' + unit.id}>
        <span className="path-node"><UnitIcon unit={unit} /></span>
        <span className="path-info"><small>UNIT {unit.roman}</small><strong>{unit.title}</strong><span>{unit.description}</span></span>
        <span className="path-count">{full ? complete + ' / ' : ''}{questions.length}{full ? ' complete' : ' questions'}</span>
        <div className="path-meter"><Bar value={percent} label={unit.title + ' completion'} /><span aria-hidden="true">{percent}%</span></div>
        <ChevronRight size={17} className="row-chevron" aria-hidden="true" />
      </Link>;
    })}
  </div>;
}

export function DifficultyProgress({ horizontal = false }: { horizontal?: boolean }) {
  const { summary } = useProgress();
  return <div className={horizontal ? 'difficulty-progress-grid' : undefined}>
    {difficultyLevels.map(level => {
      const questions = course.questions.filter(q => q.difficulty === level);
      const solved = questions.filter(q => statusFor(summary.get(q.id)) === 'solved').length;
      return <Link className={'level-progress difficulty-progress' + (horizontal ? ' card' : '')}
        key={level} to={'/practice?level=' + level}>
        <div><LevelLabel level={level} /><span>{solved} / {questions.length} solved</span></div>
        <Bar value={Math.round(solved / questions.length * 100)} label={levels[level].title + ' completion'} />
      </Link>;
    })}
  </div>;
}

export function RecentActivity({ limit = 4 }: { limit?: number }) {
  const { progress, summary } = useProgress();
  const seen = new Set<string>();
  const recent: Event[] = [];
  for (const event of [...progress.activity].sort((a, b) => Date.parse(b.at) - Date.parse(a.at))) {
    if (seen.has(event.questionId) || !course.questions.some(q => q.id === event.questionId)) continue;
    seen.add(event.questionId);
    recent.push(event);
    if (recent.length === limit) break;
  }
  if (!recent.length) return <div className="activity-empty"><span className="neutral-icon"><Clock3 size={20} /></span><Empty title="You’re starting fresh">Your recent attempts will appear here after your first exercise.</Empty></div>;
  return <ul className="activity-list">{recent.map(event => {
    const question = course.questions.find(q => q.id === event.questionId)!;
    return <li key={event.id}><Link to={questionPath(question.id)}><span><small>{question.id} · {new Date(event.at).toLocaleDateString()}</small><strong>{question.title}</strong></span><StatusLabel status={statusFor(summary.get(question.id))} /></Link></li>;
  })}</ul>;
}

export function Dashboard() {
  const { progress, summary } = useProgress();
  const reduce = useReducedMotion();
  const total = course.questions.length;
  const attempted = course.questions.filter(q => (summary.get(q.id)?.attempts ?? 0) > 0);
  const complete = course.questions.filter(q => statusFor(summary.get(q.id)) === 'solved').length;
  const percent = Math.round(complete / total * 100);
  const lastAttempt = attempted.flatMap(q => {
    const last = summary.get(q.id)?.lastSubmission;
    return last ? [last] : [];
  }).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  const resume = course.questions.find(q => q.id === progress.lastVisited?.questionId) ?? course.questions.find(q => q.id === lastAttempt?.questionId);
  const lastQuestion = course.questions.find(q => q.id === lastAttempt?.questionId);
  const lastUnit = course.units.find(unit => unit.id === resume?.unitId);
  const currentLevel = resume?.difficulty ?? 1;
  const stats = [
    { label: 'Total questions', value: total, icon: BookOpen, detail: 'Across ' + course.units.length + ' syllabus units' },
    { label: 'Attempted', value: attempted.length, icon: ListChecks, detail: 'Questions you’ve tried' },
    { label: 'Solved', value: complete, icon: CircleCheck, detail: 'Unique completed questions' },
    { label: 'Completion', value: percent + '%', icon: Target, detail: complete + ' of ' + total + ' questions complete' },
  ];
  return <motion.div initial={reduce ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}>
    <div className="dashboard-greeting">
      <div><p className="eyebrow"><span /> YOUR LEARNING SPACE</p><h1>Hey Saloni <span className="wave">👋</span></h1><p>Learn at your own pace. Grow with every problem.</p></div>
      <div className="current-level"><span className="neutral-icon"><Layers3 size={19} /></span><span><small>Current difficulty</small><strong>{levels[currentLevel].title}</strong></span></div>
    </div>
    <div className="stats" aria-label="Progress overview">
      {stats.map(({ label, value, icon: Icon, detail }) => <article className="stat card" key={label}><div className="stat-top"><span>{label}</span><Icon size={18} /></div><strong>{value}</strong><small>{detail}</small></article>)}
    </div>
    <section className="continue" aria-labelledby="continue-title">
      <div className="continue-copy"><p className="continue-tag"><Play fill="currentColor" size={11} /> {resume ? 'CONTINUE LEARNING' : 'START HERE'}</p>
        <h2 id="continue-title">{resume ? resume.title : 'Write your first line of C.'}</h2>
        <p>{resume ? 'Last visited unit · ' + lastUnit?.title : 'Start by printing a short message on two lines.'}</p>
        {lastQuestion && <p className="continue-last">Last attempt · {lastQuestion.title}</p>}
        <Link className="button continue-button" to={questionPath((resume ?? learningOrder[0]).id)}
          state={{ recommendedOrder: true }}>{resume ? 'Continue practice' : 'Start learning'}</Link>
      </div>
      <div className="code-art" aria-hidden="true">
        <div className="art-title"><div><i /><i /><i /></div><span><Code2 size={14} /> hello.c</span><Terminal size={15} /></div>
        <div className="art-body"><div><i>1</i><span className="art-key">#include</span> <span className="art-text">&lt;stdio.h&gt;</span></div><div><i>2</i></div><div><i>3</i><span className="art-key">int</span> <span className="art-fn">main</span>(<span className="art-key">void</span>) {'{'}</div><div><i>4</i>　printf(<span className="art-text">"Hello, world!\n"</span>);</div><div><i>5</i>　<span className="art-key">return</span> <span className="art-fn">0</span>;</div><div><i>6</i>{'}'}</div></div>
      </div>
    </section>
    <section className="learning-section" aria-labelledby="difficulty-title">
      <div className="section-heading"><div><h2 id="difficulty-title">Practice by difficulty</h2><p>Start with Easy, then explore Medium and Hard when you’re ready.</p></div></div>
      <DifficultyProgress horizontal />
    </section>
    <section className="learning-section" aria-labelledby="learning-title">
      <div className="section-heading"><div><h2 id="learning-title">Learning path</h2><p>Five units from your {course.syllabus} syllabus.</p></div><Link className="text-button" to="/practice">Browse all questions <ArrowUpRight size={16} /></Link></div>
      <UnitPath />
    </section>
    <section className="recent-section" aria-labelledby="recent-title">
      <div className="section-heading"><div><h2 id="recent-title">Recent activity</h2></div><Link className="text-button" to="/progress"><Activity size={16} /> View progress</Link></div><RecentActivity />
    </section>
  </motion.div>;
}
