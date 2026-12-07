import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './app.css';
import { App } from './App';
import { LocalStore } from './data/localStore';
import { supabase } from './data/supabase';
import { AuthGate } from './features/AuthGate';

// With a backend configured the app is the paired, shared one; without it, an on-device demo.
createRoot(document.getElementById('root')!).render(
  <StrictMode>{supabase ? <AuthGate sb={supabase} /> : <App store={new LocalStore()} demo />}</StrictMode>,
);
