import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { parseLoc, searchPlaces, type LatLng, type SearchHit } from '../lib/geo';
import { createMap, pinIcon } from './leaflet';

type Status = 'idle' | 'searching' | 'none' | 'error' | 'nolink';
const MSG: Record<Status, string> = {
  idle: 'חפשו בשם, הדביקו קישור מגוגל מפות, או הקישו על המפה.',
  searching: 'מחפשים…',
  none: 'לא נמצא מקום בשם הזה. נסו שם אחר או הקישו על המפה.',
  error: 'החיפוש לא זמין כרגע. אפשר להקיש על המפה או להדביק קישור מגוגל מפות.',
  nolink: 'הקישור נשמר, אבל אין בו מיקום (קישור מקוצר). הקישו על המפה כדי לנעוץ.',
};

export function LocationPicker(props: { value: LatLng | null; onChange: (loc: LatLng | null, link?: string) => void; idPrefix: string }) {
  const { value, onChange } = props;
  const [text, setText] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [status, setStatus] = useState<Status>('idle');
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const change = useRef(onChange);
  change.current = onChange;

  useEffect(() => {
    const m = createMap(box.current!);
    m.on('click', (e) => change.current({ lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) }));
    map.current = m;
    return () => { m.remove(); map.current = null; marker.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!value) { marker.current?.remove(); marker.current = null; return; }
    if (marker.current) marker.current.setLatLng(value);
    else marker.current = L.marker(value, { icon: pinIcon({ draft: true }), interactive: false }).addTo(m);
    if (!m.getBounds().pad(-0.2).contains(value)) m.setView(value, Math.max(m.getZoom(), 14));
  }, [value?.lat, value?.lng]);

  async function go() {
    const q = text.trim();
    if (!q) return;
    setHits([]);
    const p = parseLoc(q);
    if (p && p.lat !== null && p.lng !== null) { onChange({ lat: p.lat, lng: p.lng }, p.link || undefined); setStatus('idle'); return; }
    if (p && p.link) { onChange(value, p.link); setStatus('nolink'); return; }
    setStatus('searching');
    try {
      let found = await searchPlaces(q);
      // "קיבוץ דגניה א" finds nothing while "דגניה א" does: retry once without a leading descriptor.
      const rest = q.split(/\s+/).slice(1).join(' ');
      if (!found.length && rest) {
        await new Promise((r) => setTimeout(r, 1100)); // the geocoder allows one request a second
        found = await searchPlaces(rest);
      }
      setHits(found); setStatus(found.length ? 'idle' : 'none');
    } catch { setStatus('error'); }
  }

  return (
    <div className="locpick">
      <div className="locrow">
        <input
          type="text" id={props.idPrefix + '-loc'} value={text} maxLength={600} aria-label="חיפוש מקום או קישור מגוגל מפות"
          placeholder="שם מקום, כתובת או קישור מגוגל מפות"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void go(); } }}
        />
        <button type="button" className="ghost" onClick={() => void go()}>חיפוש</button>
      </div>
      {hits.length > 0 && (
        <ul className="hits">
          {hits.map((h, i) => (
            <li key={i}>
              <button type="button" onClick={() => { onChange({ lat: h.lat, lng: h.lng }); setHits([]); }}>{h.label}</button>
            </li>
          ))}
        </ul>
      )}
      <p className={'hint' + (value ? ' ok' : '')} role="status">
        {value && status === 'idle' ? `הנעץ במקום (${value.lat.toFixed(4)}, ${value.lng.toFixed(4)}). הקשה על המפה מזיזה אותו.` : MSG[status]}
      </p>
      <div className="mapbox small" ref={box} dir="ltr" />
      {value && <button type="button" className="link" onClick={() => onChange(null)}>הסרת הנעץ</button>}
    </div>
  );
}
