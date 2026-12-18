import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource/instrument-serif';
// Shared styles first, in this order; each section brings its own after them.
import './applyConfig';
import './styles/base.css';
import './styles/ink.css';
import './styles/print.css';
import './styles/logo.css';
import './styles/type.css';
import { App } from './App';

// Printed words start hidden and print as they scroll into view (styles/ink.css).
document.documentElement.classList.add('js');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
