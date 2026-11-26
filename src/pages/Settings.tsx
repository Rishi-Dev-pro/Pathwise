import { useRef, useState, type ChangeEvent } from 'react';
import { Download, HardDrive, Monitor, Moon, Sun, Trash2, Upload } from 'lucide-react';
import { useProgress } from '../context/ProgressContext';
import { Dialog } from '../components/ui';
import { freshProgress, maxBackupBytes, mergeProgress, parseProgress, type Progress } from '../lib/progress';

const themes = [{ name: 'system', label: 'System', icon: Monitor }, { name: 'light', label: 'Light', icon: Sun }, { name: 'dark', label: 'Dark', icon: Moon }] as const;
export function Settings() {
  const { progress, update } = useProgress();
  const picker = useRef<HTMLInputElement>(null);
  const importRequest = useRef(0);
  const [backup, setBackup] = useState<{ value: Progress; filename: string }>();
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [reset, setReset] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pathwise-progress-' + new Date().toLocaleDateString('sv-SE') + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ text: 'Progress backup download started.' });
  }

  async function select(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    const request = ++importRequest.current;
    setMessage(undefined);
    if (file.size > maxBackupBytes) {
      setMessage({ text: 'Choose a Pathwise backup under 16 MB.', error: true });
      return;
    }
    try {
      const value = parseProgress(await file.text());
      if (request !== importRequest.current) return;
      setMode('merge');
      setBackup({ value, filename: file.name });
    } catch {
      if (request !== importRequest.current) return;
      setMessage({ text: 'This file could not be read as a Pathwise progress backup.', error: true });
    }
  }

  return <>
    <header className="page-heading"><p className="eyebrow"><span /> WORKSPACE</p><h1>Settings</h1><p>Manage your appearance and saved progress.</p></header>
    {message && <div className={'notice ' + (message.error ? 'warning' : '')} role="status">{message.text}</div>}
    <div className="settings-stack">
      <section className="card settings-panel"><h2>Appearance</h2><p className="muted">Choose a theme for your workspace.</p>
        <div className="theme-options" role="group" aria-label="Theme preference">{themes.map(({ name, label, icon: Icon }) => <button key={name} className={'theme-tile ' + (progress.theme === name ? 'selected' : '')} aria-pressed={progress.theme === name} onClick={() => update(value => ({ ...value, theme: name }))}><Icon size={22} />{label}</button>)}</div>
      </section>
      <section className="card settings-panel"><h2>Progress backup</h2><p className="muted">Progress is stored in this browser. Export and import a backup to move it between browsers or devices.</p>
        <div className="setting-row"><span className="neutral-icon"><HardDrive size={19} /></span><div><strong>Export progress</strong><p>Download your answers, bookmarks, and practice history as JSON.</p></div><button className="button secondary" onClick={download}><Download size={17} />Export</button></div>
        <div className="setting-row"><span className="neutral-icon"><Upload size={19} /></span><div><strong>Import progress</strong><p>Merge a saved backup with this browser’s data or replace it.</p></div><button className="button secondary" onClick={() => picker.current?.click()}><Upload size={17} />Import</button><input type="file" accept=".json,application/json" hidden ref={picker} onChange={select} /></div>
      </section>
      <section className="card settings-panel"><h2>Reset progress</h2><div className="setting-row"><span className="neutral-icon"><Trash2 size={19} /></span><div><strong>Start fresh</strong><p>Clear answers, drafts, bookmarks, and activity from this browser.</p></div><button className="button danger-outline" onClick={() => setReset(true)}>Reset progress</button></div></section>
    </div>
    {backup && <Dialog title="Import progress" onClose={() => setBackup(undefined)}>
      <p className="muted">{backup.filename} contains {backup.value.activity.length} practice events and {Object.keys(backup.value.questions).length} question records.</p>
      <fieldset className="import-modes"><legend>Choose how to import</legend>
        <label className="option"><input type="radio" name="import-mode" checked={mode === 'merge'} onChange={() => setMode('merge')} /><span><strong>Merge progress</strong><small>Combine history and bookmarks and keep the most recent draft for each question.</small></span></label>
        <label className="option"><input type="radio" name="import-mode" checked={mode === 'replace'} onChange={() => setMode('replace')} /><span><strong>Replace progress</strong><small>Overwrite this browser’s data with the selected backup.</small></span></label>
      </fieldset>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setBackup(undefined)}>Cancel</button><button className={mode === 'replace' ? 'button danger' : 'button primary'} onClick={() => {
        const saved = update(value => mode === 'merge' ? mergeProgress(value, backup.value) : backup.value, 'replace');
        setBackup(undefined);
        setMessage(saved
          ? { text: mode === 'merge' ? 'Backup merged.' : 'Progress replaced from backup.' }
          : { text: 'Import could not be saved. Your current progress is still available.', error: true });
      }}>{mode === 'merge' ? 'Merge backup' : 'Replace with backup'}</button></div>
    </Dialog>}
    {reset && <Dialog title="Reset all practice progress?" onClose={() => setReset(false)}><p>Answers, drafts, bookmarks, and practice history will be cleared. An exported backup can restore them later.</p><div className="dialog-actions"><button className="button secondary" onClick={() => setReset(false)}>Cancel</button><button className="button danger" onClick={() => {
      const saved = update(value => ({ ...freshProgress(), theme: value.theme }), 'replace');
      setReset(false);
      setMessage(saved ? { text: 'Practice progress reset.' } : { text: 'Reset could not be saved. Your current progress is still available.', error: true });
    }}>Reset progress</button></div></Dialog>}
  </>;
}
