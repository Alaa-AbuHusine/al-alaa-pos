import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { setupBrowserApiFallback } from './api/browserApiFallback';
// Fonts are bundled with the app so it looks the same without an internet connection.
import '@fontsource/cairo/400.css';
import '@fontsource/cairo/500.css';
import '@fontsource/cairo/600.css';
import '@fontsource/cairo/700.css';
import '@fontsource/cairo/800.css';
import '@fontsource/cairo/900.css';
import '@fontsource/tajawal/400.css';
import '@fontsource/tajawal/500.css';
import '@fontsource/tajawal/700.css';
import '@fontsource/tajawal/800.css';
import './index.css';

// Automatically provide in-browser fallback if running in a web browser without Electron preload
setupBrowserApiFallback();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
