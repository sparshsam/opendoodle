import '@fontsource-variable/inter/wght.css';
import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/geist-mono/wght.css';
import './ui/styles/tokens.css';
import './ui/styles/base.css';
import './ui/styles/app.css';
import { createRoot } from 'react-dom/client';
import { App } from './ui/app/App';

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<App />);
}
