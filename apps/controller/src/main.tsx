import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { unlockSoundOnTouch } from './feel.ts';
import './app.css';

unlockSoundOnTouch();

createRoot(document.getElementById('root')!).render(<App />);
