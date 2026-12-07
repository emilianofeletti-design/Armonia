import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register service worker for offline lesson/quiz caching and automatic updates
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(<App />);
