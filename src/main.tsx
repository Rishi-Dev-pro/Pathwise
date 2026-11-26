import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import './styles.css';
import { App } from './App';
import { ProgressProvider } from './context/ProgressContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><ProgressProvider><App /></ProgressProvider></BrowserRouter></StrictMode>,
);
