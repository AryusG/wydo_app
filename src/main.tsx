import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import './globals.css';
import Preview from './pages/Preview';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Preview />
  </StrictMode>,
);
