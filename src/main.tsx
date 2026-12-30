import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorRecovery } from './components/ErrorRecovery';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorRecovery scope="app">
      <App />
    </ErrorRecovery>
  </React.StrictMode>
);
