import { useEffect, useState } from 'react';
import { useProgress } from '../context/ProgressContext';

export function useTheme() {
  const { progress, update } = useProgress();
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const change = () => setSystemDark(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);
  const dark = progress.theme === 'system' ? systemDark : progress.theme === 'dark';
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#161b18' : '#f6f7f3');
  }, [dark]);
  return { dark, toggle: () => update(p => ({ ...p, theme: dark ? 'light' : 'dark' })) };
}
