import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { CATEGORIES, photosOf, type Category, type Snapshot } from '../data/store';
import { buildCountries, visitedCountries, HOME_VIEW, type Country, type LatLng } from '../lib/geo';
import { AddPlaceForm } from './AddPlaceForm';
import { createMap, pinIcon } from './leaflet';
import { PlaceCard } from './PlaceCard';

type Filter = Category | 'all' | 'done';

export function MapView({ snap }: { snap: Snapshot }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const fitted = useRef(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [sel, setSel] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<LatLng | null>(null);
  const [countries, setCountries] = useState<Country[]>([]);
  const addingRef = useRef(adding);
  addingRef.current = adding;

  useEffect(() => {
    const m = createMap(box.current!);
    layer.current = L.layerGroup().addTo(m);
    m.on('click', (e) => {
      if (addingRef.current) setDraft({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) });
      else setSel(null);
    });
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    let live = true;
    fetch(import.meta.env.BASE_URL + 'world.json')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((raw) => { if (live) setCountries(buildCountries(raw)); })
      .catch(() => { /* the map works without the country count */ });
    return () => { live = false; };
  }, []);

  const located = useMemo(() => snap.places.filter((p) => p.lat !== null && p.lng !== null), [snap.places]);
  const shown = useMemo(
    () => located.filter((p) => filter === 'all' || (filter === 'done' ? p.done : p.category === filter)),
    [located, filter],
  );
  const seen = useMemo(
    () => visitedCountries(countries, located.filter((p) => p.done).map((p) => ({ lat: p.lat!, lng: p.lng! }))),
    [countries, located],
  );

  useEffect(() => {
    const g = layer.current, m = map.current;
    if (!g || !m) return;
    g.clearLayers();
    for (const p of shown) {
      const first = p.done ? photosOf(snap, p.id)[0] : undefined;
      L.marker([p.lat!, p.lng!], {
        icon: pinIcon({ category: p.category, done: p.done, photo: first?.url, selected: p.id === sel }),
        title: p.name, alt: p.name, keyboard: true, zIndexOffset: p.id === sel ? 1000 : 0,
      }).on('click', () => { setSel(p.id); setAdding(false); setDraft(null); }).addTo(g);
    }
    if (draft) L.marker(draft, { icon: pinIcon({ draft: true }), interactive: false }).addTo(g);
    if (!fitted.current && snap.ready) {
      fitted.current = true;
      if (shown.length) m.fitBounds(L.latLngBounds(shown.map((p) => [p.lat!, p.lng!] as [number, number])).pad(0.25), { maxZoom: 13 });
      else m.setView(HOME_VIEW.center, HOME_VIEW.zoom);
    }
  }, [shown, snap.photos, snap.ready, sel, draft]);

  const selected = snap.places.find((p) => p.id === sel);
  const missing = snap.places.length - located.length;
  const used = new Set(located.map((p) => p.category));

  return (
    <section className="stack">
      <div className="mapsum">
        <p>
          <b>{located.length}</b> נעצים במפה
          {seen.length > 0 && <> · היינו ב־<b>{seen.length}</b> {seen.length === 1 ? 'מדינה' : 'מדינות'}</>}
          {missing > 0 && <> · {missing} מקומות עוד בלי מיקום</>}
        </p>
        {seen.length > 0 && (
          <div className="chips">
            {seen.map((c) => (
              <button key={c.key} type="button" className="chip" onClick={() => map.current?.fitBounds([[c.bb[1], c.bb[0]], [c.bb[3], c.bb[2]]])}>{c.label}</button>
            ))}
          </div>
        )}
      </div>
      <div className="chips" role="group" aria-label="מה להציג במפה">
        <button type="button" className="chip" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>הכול</button>
        {CATEGORIES.filter((c) => used.has(c.id)).map((c) => (
          <button key={c.id} type="button" className="chip" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>{c.label}</button>
        ))}
        <button type="button" className="chip" aria-pressed={filter === 'done'} onClick={() => setFilter('done')}>רק איפה שהיינו</button>
      </div>
      <div className={'mapwrap' + (adding ? ' picking' : '')}>
        <div className="mapbox" ref={box} dir="ltr" aria-label="מפה עם הנעצים שלנו" />
        {adding && !draft && <div className="banner">התקרבו והקישו על המפה במקום שרוצים לנעוץ.</div>}
      </div>
      <div className="actions">
        <button type="button" className={adding ? 'ghost' : 'primary'} onClick={() => { setAdding(!adding); setDraft(null); setSel(null); }}>
          {adding ? 'ביטול' : 'נעיצת מקום חדש במפה'}
        </button>
        <button type="button" className="ghost" onClick={() => map.current?.setView(HOME_VIEW.center, HOME_VIEW.zoom)}>בארץ</button>
        <button type="button" className="ghost" onClick={() => map.current?.setView([25, 15], 2)}>כל העולם</button>
      </div>
      {adding && draft && <AddPlaceForm presetLoc={draft} hidePicker onAdded={() => { setAdding(false); setDraft(null); }} />}
      {selected && <ul className="list"><PlaceCard place={selected} photos={photosOf(snap, selected.id)} /></ul>}
      {!selected && !adding && snap.ready && located.length === 0 && (
        <p className="empty"><b>עוד אין נעצים במפה</b>לחצו על "נעיצת מקום חדש במפה", או הוסיפו מיקום למקום מהרשימה.</p>
      )}
    </section>
  );
}
