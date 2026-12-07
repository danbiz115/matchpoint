import { useEffect, useState } from 'react';
import { CATEGORIES, type Category } from '../data/store';
import type { LatLng } from '../lib/geo';
import { useStore } from './context';
import { LocationPicker } from './LocationPicker';

export function AddPlaceForm(props: { presetLoc?: LatLng | null; defaultCategory?: Category; onAdded?: () => void; hidePicker?: boolean }) {
  const store = useStore();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>(props.defaultCategory ?? 'food');
  const [area, setArea] = useState('');
  const [note, setNote] = useState('');
  const [loc, setLoc] = useState<LatLng | null>(props.presetLoc ?? null);
  const [link, setLink] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (props.presetLoc !== undefined) setLoc(props.presetLoc); }, [props.presetLoc?.lat, props.presetLoc?.lng]);
  useEffect(() => { if (props.defaultCategory) setCategory(props.defaultCategory); }, [props.defaultCategory]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await store.addPlace({ name, category, area, note, lat: loc?.lat, lng: loc?.lng, mapsUrl: link });
      setName(''); setArea(''); setNote(''); setLoc(null); setLink(''); setShowMap(false);
      props.onAdded?.();
    } catch { /* the app shows that the change was not saved; keep the form filled */ } finally { setBusy(false); }
  }

  return (
    <form className="card form" onSubmit={submit} autoComplete="off">
      <label className="full">שם המקום
        <input type="text" id="add-name" value={name} maxLength={80} required placeholder="מסעדה, מסלול, פארק, עיר…" onChange={(e) => setName(e.target.value)} />
      </label>
      <label>סוג
        <select id="add-category" value={category} onChange={(e) => setCategory(e.target.value as Category)}>
          {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.one}</option>)}
        </select>
      </label>
      <label>איפה
        <input type="text" id="add-area" value={area} maxLength={60} placeholder="עיר, אזור או מדינה" onChange={(e) => setArea(e.target.value)} />
      </label>
      <label className="full">הערה
        <input type="text" id="add-note" value={note} maxLength={300} placeholder="מי המליץ, מה לא לפספס, מתי כדאי" onChange={(e) => setNote(e.target.value)} />
      </label>
      {!props.hidePicker && (
        <div className="full">
          {showMap
            ? <LocationPicker idPrefix="add" value={loc} onChange={(l, k) => { setLoc(l); if (k) setLink(k); }} />
            : <button type="button" className="ghost" onClick={() => setShowMap(true)}>{loc ? 'שינוי המיקום במפה' : 'הוספת מיקום במפה'}</button>}
        </div>
      )}
      {props.hidePicker && loc && <p className="hint ok full">הנעץ שבחרתם במפה יישמר עם המקום.</p>}
      <div className="actions full">
        <button className="primary" type="submit" disabled={busy || !name.trim()}>הוספה לרשימה</button>
      </div>
    </form>
  );
}
