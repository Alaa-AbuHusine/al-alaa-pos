import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { setupBrowserApiFallback } from './api/browserApiFallback';
import './index.css';

// Automatically provide in-browser fallback if running in a web browser without Electron preload
setupBrowserApiFallback();

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
