import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SwUpdateToast } from './components/SwUpdateToast';
import { registerPwaLifecycle } from './lib/offlineQueue';

registerPwaLifecycle();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
      <SwUpdateToast />
    </ErrorBoundary>
  </React.StrictMode>
);
