import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Braces, GitFork, Layers3, Workflow, FileText, Circle, CircleCheck, CircleDot, CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { levels } from '../data/course';
import type { Difficulty, Unit } from '../data/questions/model';
import type { Status } from '../lib/progress';

export const statusNames: Record<Status, string> = {
  'not-started': 'Not started', attempted: 'Attempted', solved: 'Solved', 'needs-review': 'Needs review',
};
const statusIcons = { 'not-started': Circle, attempted: CircleDot, solved: CircleCheck, 'needs-review': CircleHelp };
const unitIcons = [Braces, GitFork, Layers3, Workflow, FileText];
export const questionPath = (id: string) => '/practice/' + id;

export function UnitIcon({ unit }: { unit: Unit }) {
  const Icon = unitIcons[Number(unit.id.split('-')[1]) - 1] ?? Braces;
  return <span className={'unit-icon ' + unit.color}><Icon size={20} aria-hidden="true" /></span>;
}
export function StatusLabel({ status }: { status: Status }) {
  const Icon = statusIcons[status];
  return <span className={'status ' + status}><Icon size={14} aria-hidden="true" />{statusNames[status]}</span>;
}
export function LevelLabel({ level }: { level: Difficulty }) {
  return <span className={'level level-' + level}><span className="level-bars" aria-hidden="true"><i /><i /><i /></span>{levels[level].title}</span>;
}
export function Bar({ value, label }: { value: number; label: string }) {
  return <div className="track" role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}>
    <span style={{ width: value + '%' }} />
  </div>;
}
export function Empty({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3><p>{children}</p>{action}</div>;
}
export function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return <dialog ref={ref} className="dialog" aria-labelledby={titleId} onCancel={event => { event.preventDefault(); onClose(); }}>
    <h2 id={titleId}>{title}</h2>{children}
  </dialog>;
}
export function Missing() {
  return <Empty title="Page unavailable" action={<Link className="button primary" to="/practice">Browse questions</Link>}>Choose a question from the explorer to continue practising.</Empty>;
}
