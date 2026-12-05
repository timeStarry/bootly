import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './App';

const rootElement = document.getElementById('bootly-root');
if (!rootElement) {
  throw new Error('Missing #bootly-root mount element');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
