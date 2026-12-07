import { createContext, useContext, useEffect, useState } from 'react';
import type { Snapshot, Store } from '../data/store';

export const StoreCtx = createContext<Store | null>(null);
export function useStore(): Store {
  const s = useContext(StoreCtx);
  if (!s) throw new Error('no store');
  return s;
}
export function useSnapshot(store: Store): Snapshot {
  const [snap, setSnap] = useState<Snapshot>({ ready: false, places: [], photos: [] });
  useEffect(() => store.subscribe(setSnap), [store]);
  return snap;
}

export type Route = { view: 'list' } | { view: 'map' } | { view: 'place'; id: string };
export function parseRoute(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/');
  if (parts[0] === 'map') return { view: 'map' };
  if (parts[0] === 'place' && parts[1]) return { view: 'place', id: decodeURIComponent(parts[1]) };
  return { view: 'list' };
}
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.hash));
  useEffect(() => {
    const on = () => { setRoute(parseRoute(location.hash)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
export const placeHref = (id: string) => '#/place/' + encodeURIComponent(id);
export const fmtDate = (ts: number) => new Date(ts).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: '2-digit' });
