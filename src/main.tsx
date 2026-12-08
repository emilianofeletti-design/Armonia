import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { initPWAUpdater } from './lib/pwaUpdater';
import './index.css';

// Register service worker with foreground/visibility cache-busting update checks
initPWAUpdater();

createRoot(document.getElementById('root')!).render(<App />);
