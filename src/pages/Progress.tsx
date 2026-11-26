import { Activity, Bookmark, CircleCheck, Lightbulb } from 'lucide-react';
import { course, levels } from '../data/course';
import { countsAsAttempt, statusFor } from '../lib/progress';
import { useProgress } from '../context/ProgressContext';
import { Bar } from '../components/ui';
import { RecentActivity, UnitPath } from './Dashboard';

export function ProgressPage() {
  const { progress, summary } = useProgress();
  const questions = course.questions;
  const attempted = questions.filter(q => summary.has(q.id));
  const auto = attempted.reduce((acc, q) => {
    const s = summary.get(q.id)!;
    return { correct: acc.correct + s.correct, incorrect: acc.incorrect + s.incorrect };
  }, { correct: 0, incorrect: 0 });
  const totalChecked = auto.correct + auto.incorrect;
  const saved = questions.filter(q => progress.questions[q.id]?.bookmarked).length;
  const manual = attempted.filter(q => summary.get(q.id)?.selfAssessed).length;
  const hints = questions.filter(q => progress.questions[q.id]?.hintViewed).length;
  const validQuestions = new Set(attempted.map(q => q.id));
  const attemptsByDay = new Map<string, number>();
  for (const event of progress.activity) {
    if (!countsAsAttempt(event.outcome) || !validQuestions.has(event.questionId)) continue;
    const day = new Date(event.at).toDateString();
    attemptsByDay.set(day, (attemptsByDay.get(day) ?? 0) + 1);
  }
  const days = Array.from({ length: 28 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (27 - i));
    const key = date.toDateString();
    return { date, count: attemptsByDay.get(key) ?? 0 };
  });
  const metrics = [
    { icon: Activity, label: 'Practice attempts', value: attempted.reduce((sum, q) => sum + summary.get(q.id)!.attempts, 0), detail: totalChecked ? Math.round(auto.correct / totalChecked * 100) + '% automatic accuracy' : 'Accuracy appears after a checked answer' },
    { icon: CircleCheck, label: 'Self-assessed exercises', value: manual, detail: 'Code exercises marked complete by you' },
    { icon: Lightbulb, label: 'Hints used', value: hints, detail: 'Questions with a hint revealed' },
    { icon: Bookmark, label: 'Bookmarked', value: saved, detail: 'Exercises saved for later' },
  ];
  return <>
    <header className="page-heading"><p className="eyebrow"><span /> {course.syllabus}</p><h1>My Progress</h1><p>See what you’ve practised and what’s ready for review.</p></header>
    <div className="stats">{metrics.map(({ icon: Icon, label, value, detail }) => <article className="stat card" key={label}><div className="stat-top"><span>{label}</span><Icon size={18} /></div><strong>{value}</strong><small>{detail}</small></article>)}</div>
    <div className="progress-grid">
      <section className="card progress-panel"><h2>Practice timeline</h2><p className="muted">Attempts over the past 28 days</p>
        <ol className="timeline">{days.map(({ date, count }) => <li key={date.toDateString()} className={'day day-' + Math.min(count, 4)} title={date.toLocaleDateString() + ' · ' + count + ' attempts'}><span className="sr-only">{date.toLocaleDateString()}, {count} attempts</span></li>)}</ol>
        <div className="timeline-labels"><span>27 days ago</span><span>Today</span></div>
      </section>
      <section className="card progress-panel"><h2>Difficulty breakdown</h2>
        {([1, 2, 3] as const).map(level => {
          const subset = questions.filter(q => q.difficulty === level);
          const done = subset.filter(q => statusFor(summary.get(q.id)) === 'solved').length;
          return <div className="level-progress" key={level}><div><strong>{levels[level].title}</strong><span>{done} / {subset.length}</span></div><Bar value={Math.round(done / subset.length * 100)} label={levels[level].title + ' completion'} /></div>;
        })}
      </section>
    </div>
    <section className="learning-section"><div className="section-heading"><h2>Unit progress</h2></div><UnitPath full /></section>
    <section className="recent-section"><div className="section-heading"><h2>Recent activity</h2></div><RecentActivity limit={10} /></section>
  </>;
}
