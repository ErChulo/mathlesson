import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { DECK_DATA_ID, STUDENT_DATA_ID } from './app/student';
import type { Lesson } from './lessons/types';
import './styles/app.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Missing #root element');
}

const DeckPage = lazy(() => import('./deck/DeckPage'));
const deck = document.getElementById(DECK_DATA_ID)?.textContent;

createRoot(rootElement).render(
  <StrictMode>
    {deck ? (
      <Suspense fallback={null}>
        <DeckPage lesson={JSON.parse(deck) as Lesson} />
      </Suspense>
    ) : (
      <App />
    )}
  </StrictMode>,
);

// The usage statistics belong to the app, not to what it exports.
if (!deck && !document.getElementById(STUDENT_DATA_ID)) void import('./telemetry/start').then((stats) => stats.startUxStats());
