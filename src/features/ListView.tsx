import { useMemo, useState } from 'react';
import { CATEGORIES, photosOf, type Category, type Snapshot } from '../data/store';
import { AddPlaceForm } from './AddPlaceForm';
import { PlaceCard } from './PlaceCard';

type Status = 'todo' | 'done' | 'all';
const STATUS: { id: Status; label: string }[] = [{ id: 'todo', label: 'רוצים' }, { id: 'done', label: 'היינו' }, { id: 'all', label: 'הכול' }];

export function ListView({ snap }: { snap: Snapshot }) {
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [status, setStatus] = useState<Status>('todo');
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState<string | null>(null);

  const inCat = useMemo(() => snap.places.filter((p) => cat === 'all' || p.category === cat), [snap.places, cat]);
  const rows = useMemo(
    () => inCat
      .filter((p) => status === 'all' || (status === 'done') === p.done)
      .sort((a, b) => (a.done !== b.done ? (a.done ? 1 : -1) : a.done ? (b.visitedAt ?? 0) - (a.visitedAt ?? 0) : b.createdAt - a.createdAt)),
    [inCat, status],
  );
  const used = new Set(snap.places.map((p) => p.category));

  function draw() {
    let pool = inCat.filter((p) => !p.done);
    if (pool.length > 1) pool = pool.filter((p) => p.name !== pick);
    setPick(pool.length ? pool[Math.floor(Math.random() * pool.length)].name : '');
  }

  let empty: [string, string] | null = null;
  if (!rows.length) {
    if (!snap.places.length) empty = ['הרשימה עוד ריקה', 'הוסיפו את המקום הראשון שאתם רוצים לחוות ביחד.'];
    else if (status === 'todo' && inCat.length && inCat.every((p) => p.done)) empty = ['עשיתם הכול!', 'הגיע הזמן להוסיף חלומות חדשים.'];
    else if (status === 'done') empty = ['עוד לא סימנתם אף מקום', 'אחרי שתבקרו במקום, לחצו על הריבוע שלידו.'];
    else empty = ['אין כאן מקומות', 'נסו סינון אחר.'];
  }

  return (
    <section className="stack">
      <div className="actions">
        <button type="button" className="primary" aria-expanded={adding} onClick={() => setAdding(!adding)}>{adding ? 'סגירה' : 'הוספת מקום'}</button>
        <button type="button" className="ghost" onClick={draw}>הגרילו לנו מקום</button>
      </div>
      {adding && <AddPlaceForm defaultCategory={cat === 'all' ? undefined : cat} onAdded={() => { setAdding(false); if (status === 'done') setStatus('todo'); }} />}
      {pick !== null && (
        <div className="pick">
          <div><small>הפעם הולכים ל…</small><strong>{pick || 'אין מקומות להגריל מהם'}</strong></div>
          <div className="actions"><button type="button" onClick={draw}>הגרלה נוספת</button><button type="button" onClick={() => setPick(null)}>סגירה</button></div>
        </div>
      )}
      <div className="filters">
        <div className="tabs" role="group" aria-label="סינון לפי מצב">
          {STATUS.map((s) => <button key={s.id} type="button" aria-pressed={status === s.id} onClick={() => setStatus(s.id)}>{s.label}</button>)}
        </div>
        <div className="chips" role="group" aria-label="סינון לפי סוג">
          <button type="button" className="chip" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>כל הסוגים</button>
          {CATEGORIES.filter((c) => used.has(c.id) || cat === c.id).map((c) => (
            <button key={c.id} type="button" className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>
          ))}
        </div>
      </div>
      <ul className="list">
        {!snap.ready && <li className="empty">טוענים…</li>}
        {snap.ready && empty && <li className="empty"><b>{empty[0]}</b>{empty[1]}</li>}
        {rows.map((p) => <PlaceCard key={p.id} place={p} photos={photosOf(snap, p.id)} />)}
      </ul>
    </section>
  );
}
