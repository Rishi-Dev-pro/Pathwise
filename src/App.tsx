import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { Bookmark, BookOpen, ChartNoAxesColumn, LayoutGrid, Moon, Settings as SettingsIcon, Sun, PanelLeft, X } from 'lucide-react';
import { useTheme } from './lib/theme';
import { useProgress } from './context/ProgressContext';
import { Dashboard } from './pages/Dashboard';
import { Explorer } from './pages/Explorer';
import { Workspace } from './pages/Workspace';
import { ProgressPage } from './pages/Progress';
import { Settings } from './pages/Settings';
import { Dialog, Missing } from './components/ui';
import { course } from './data/course';

const links = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/practice', label: 'Question Explorer', icon: BookOpen },
  { to: '/bookmarks', label: 'Bookmarks', icon: Bookmark },
  { to: '/progress', label: 'My Progress', icon: ChartNoAxesColumn },
] as const;

function Navigation({ close }: { close?: () => void }) {
  return <>
    <Link className="brand" to="/" onClick={close}><img className="brand-mark" src="/pathwise.svg" alt="" width="39" height="39" /><span>Pathwise<small>SEC101 WORKSPACE</small></span></Link>
    <nav aria-label="Main navigation">
      <p className="nav-label">WORKSPACE</p>
      {links.map(({ to, label, icon: Icon, ...props }) => <NavLink key={to} to={to} {...props} onClick={close}><Icon size={18} />{label}</NavLink>)}
    </nav>
    <div className="sidebar-bottom">
      <NavLink to="/settings" onClick={close}><SettingsIcon size={18} />Settings</NavLink>
      <div className="sidebar-profile"><span className="avatar" aria-hidden="true">S</span><span><strong>Saloni</strong><small>BCA student</small></span></div>
    </div>
  </>;
}

export function App() {
  const { dark, toggle } = useTheme();
  const { storageError } = useProgress();
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const main = useRef<HTMLElement>(null);
  const previousPath = useRef(pathname);
  const section = pathname === '/practice' || pathname.startsWith('/practice/') ? 'Question Explorer' : links.find(link => link.to === pathname)?.label ?? (pathname === '/settings' ? 'Settings' : 'Page unavailable');
  useEffect(() => {
    const question = course.questions.find(item => pathname === '/practice/' + item.id);
    document.title = pathname === '/' ? 'Pathwise' : (question?.title ?? section) + ' | Pathwise';
    if (previousPath.current === pathname) return;
    previousPath.current = pathname;
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname, section]);
  return <div className="shell">
    <a className="skip-link" href="#content">Skip to content</a>
    <aside className="sidebar"><Navigation /></aside>
    {menu && <Dialog title="Navigation" onClose={() => setMenu(false)}>
      <button className="icon-button mobile-close" aria-label="Close navigation" onClick={() => setMenu(false)}><X size={20} /></button>
      <div className="drawer"><Navigation close={() => setMenu(false)} /></div>
    </Dialog>}
    <div className="surface">
      <header className="topbar">
        <div className="breadcrumbs"><button className="icon-button menu-toggle" onClick={() => setMenu(true)} aria-label="Open navigation" aria-haspopup="dialog" aria-expanded={menu}><PanelLeft size={20} /></button><Link to="/" className="breadcrumb-course">Pathwise</Link><span className="breadcrumb-slash" aria-hidden="true">/</span><strong>{section}</strong></div>
        <div className="header-actions"><button className="icon-button" onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Switch to light mode' : 'Switch to dark mode'}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button><Link className="avatar header-avatar" to="/settings" aria-label="Saloni’s settings">S</Link></div>
      </header>
      <main className="content" id="content" tabIndex={-1} ref={main}>
        {storageError && <p className="notice warning" role="status">{storageError} <Link to="/settings">Open settings</Link></p>}
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/practice" element={<Explorer />} />
          <Route path="/practice/:id" element={<Workspace />} />
          <Route path="/bookmarks" element={<Explorer bookmarksOnly />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Missing />} />
        </Routes>
      </main>
    </div>
  </div>;
}
