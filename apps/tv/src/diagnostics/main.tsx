import { createRoot } from 'react-dom/client';
import '../screen.css';
import './diagnostics.css';
import { Diagnostics } from './Diagnostics.tsx';

createRoot(document.getElementById('root')!).render(<Diagnostics />);
