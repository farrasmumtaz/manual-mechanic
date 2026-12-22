import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './queryClient';
import { initTheme } from './useTheme';
import { initLanguage, useLanguage } from './i18n/language';
import '@fontsource/poppins/300.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import '@fontsource/ibm-plex-mono/600.css';
import './styles.css';
import './industrial.css';
import './baru.css';
import './auth.css';

initTheme();

/** Renders the whole app again in the new language, keeping what the user has open or typed. */
function Root() {
  useLanguage();
  return <QueryClientProvider client={queryClient}><App /></QueryClientProvider>;
}

void initLanguage().then(() => ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Root /></React.StrictMode>));
