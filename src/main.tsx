import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './app.css';
import { App } from './App';
import { LocalStore } from './data/localStore';

// Until sign-in and pairing exist, the on-device store backs the whole app.
const store = new LocalStore();
createRoot(document.getElementById('root')!).render(<StrictMode><App store={store} /></StrictMode>);
