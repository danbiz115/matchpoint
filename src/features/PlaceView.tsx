import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, photosOf, type Category, type Place, type Snapshot } from '../data/store';
import { shrinkImage } from '../lib/image';
import { useStore } from './context';
import { LocationPicker } from './LocationPicker';
import { CheckButton, PlaceLinks, Stamp } from './PlaceCard';

const dateValue = (ts: number | null) => {
  if (!ts) return '';
  const d = new Date(ts), p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

/** A text field that saves when the user leaves it, so typing never fights incoming updates. */
function SavedText(props: { id: string; value: string; max: number; rows?: number; placeholder?: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(props.value);
  useEffect(() => setV(props.value), [props.value]);
  const common = {
    id: props.id, value: v, maxLength: props.max, placeholder: props.placeholder,
    onBlur: () => { if (v.trim() !== props.value) props.onSave(v.trim()); },
  };
  return props.rows
    ? <textarea {...common} rows={props.rows} onChange={(e) => setV(e.target.value)} />
    : <input type="text" {...common} onChange={(e) => setV(e.target.value)} />;
}

export function PlaceView({ snap, id }: { snap: Snapshot; id: string }) {
  const store = useStore();
  const place = snap.places.find((p) => p.id === id);
  const photos = photosOf(snap, id);
  const file = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [failed, setFailed] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const [confirmPhoto, setConfirmPhoto] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [open]);

  if (!snap.ready) return <p className="empty">טוענים…</p>;
  if (!place) return <div className="empty"><b>המקום לא נמצא</b><a href="#/">חזרה לרשימה</a></div>;
  const save = (patch: Partial<Place>) => void store.updatePlace(place.id, patch);

  async function addFiles(list: FileList | null) {
    const files = Array.from(list ?? []);
    if (!files.length) return;
    setFailed(0); setUploading(files.length);
    let bad = 0;
    for (const f of files) {
      try { await store.addPhoto(id, await shrinkImage(f)); } catch { bad++; }
      setUploading((n) => n - 1);
    }
    setFailed(bad);
  }
  const big = photos.find((p) => p.id === open);

  return (
    <section className="stack">
      <a className="back" href="#/">→ חזרה לרשימה</a>
      <div className={'ticket detail' + (place.done ? ' done' : '')}>
        <CheckButton place={place} />
        <div className="body">
          <h2 className="name">{place.name}</h2>
          <div className="row"><PlaceLinks place={place} /></div>
        </div>
        <Stamp place={place} />
      </div>

      <div className="card form">
        <label className="full">שם
          <SavedText id="p-name" value={place.name} max={80} onSave={(v) => v && save({ name: v })} />
        </label>
        <label>סוג
          <select id="p-category" value={place.category} onChange={(e) => save({ category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.one}</option>)}
          </select>
        </label>
        <label>איפה
          <SavedText id="p-area" value={place.area} max={60} placeholder="עיר, אזור או מדינה" onSave={(v) => save({ area: v })} />
        </label>
        <label className="full">הערה לפני שהולכים
          <SavedText id="p-note" value={place.note} max={300} onSave={(v) => save({ note: v })} />
        </label>
      </div>

      <div className="card stack">
        <h3>הזיכרון שלנו</h3>
        {!place.done && <p className="hint">עוד לא הייתם כאן. סמנו וי למעלה אחרי הביקור, ואפשר כבר עכשיו להוסיף תמונות.</p>}
        {place.done && (
          <div className="form flat">
            <label>מתי היינו
              <input type="date" id="p-date" value={dateValue(place.visitedAt)} onChange={(e) => save({ visitedAt: e.target.value ? new Date(e.target.value + 'T12:00').getTime() : null })} />
            </label>
            <div className="field">איך היה
              <span className="stars" role="group" aria-label="דירוג">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" className={n <= place.rating ? 'on' : ''} aria-label={n + ' כוכבים'} aria-pressed={n === place.rating}
                    onClick={() => save({ rating: place.rating === n ? 0 : n })}>★</button>
                ))}
              </span>
            </div>
            <label className="full">מה היה שם
              <SavedText id="p-memory" value={place.memoryText} max={4000} rows={4} placeholder="מה אכלנו, מה ראינו, על מה צחקנו" onSave={(v) => save({ memoryText: v })} />
            </label>
          </div>
        )}
        <div className="gallery">
          {photos.map((p) => (
            <figure key={p.id}>
              <button type="button" className="shot" onClick={() => setOpen(p.id)} aria-label="הגדלת התמונה"><img src={p.url} alt={'תמונה מ' + place.name} loading="lazy" /></button>
              {confirmPhoto === p.id
                ? <figcaption><button type="button" className="link danger" onClick={() => { setConfirmPhoto(null); void store.deletePhoto(p.id); }}>כן, להסיר</button><button type="button" className="link" onClick={() => setConfirmPhoto(null)}>ביטול</button></figcaption>
                : <figcaption><button type="button" className="link" onClick={() => setConfirmPhoto(p.id)}>הסרה</button></figcaption>}
            </figure>
          ))}
        </div>
        <div className="actions">
          <button type="button" className="ghost" disabled={uploading > 0} onClick={() => file.current?.click()}>
            {uploading > 0 ? `מוסיפים ${uploading} תמונות…` : photos.length ? 'הוספת תמונות נוספות' : 'הוספת תמונות'}
          </button>
          <span className="hint">{photos.length ? `${photos.length} תמונות` : 'אפשר לבחור כמה תמונות בבת אחת.'}</span>
        </div>
        {failed > 0 && <p className="hint danger" role="alert">{failed} תמונות לא נוספו. נסו שוב בפורמט JPEG או PNG.</p>}
        <input ref={file} id="p-photos" type="file" accept="image/*" multiple hidden onChange={(e) => { void addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      <div className="card stack">
        <h3>המיקום במפה</h3>
        {moving || place.lat === null
          ? <LocationPicker idPrefix="p" value={place.lat !== null && place.lng !== null ? { lat: place.lat, lng: place.lng } : null}
              onChange={(l, link) => save({ lat: l?.lat ?? null, lng: l?.lng ?? null, ...(link ? { mapsUrl: link } : {}) })} />
          : <div className="actions"><a className="ghost" href="#/map">הצגה במפה</a><button type="button" className="ghost" onClick={() => setMoving(true)}>הזזת הנעץ</button></div>}
      </div>

      <div className="actions">
        {confirmDelete
          ? <><button type="button" className="link danger" onClick={() => { void store.deletePlace(place.id); location.hash = '#/'; }}>כן, למחוק את המקום והתמונות</button><button type="button" className="link" onClick={() => setConfirmDelete(false)}>ביטול</button></>
          : <button type="button" className="link" onClick={() => setConfirmDelete(true)}>מחיקת המקום</button>}
      </div>

      {big && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label="תמונה מוגדלת" onClick={() => setOpen(null)}>
          <img src={big.url} alt={'תמונה מ' + place.name} />
          <button type="button" autoFocus onClick={() => setOpen(null)}>סגירה</button>
        </div>
      )}
    </section>
  );
}
