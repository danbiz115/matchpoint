import { categoryLabel, type Photo, type Place } from '../data/store';
import { directionsUrl, mapsUrl } from '../lib/geo';
import { fmtDate, placeHref, useStore } from './context';

export function CheckButton({ place }: { place: Place }) {
  const store = useStore();
  return (
    <button
      type="button" className="check" aria-pressed={place.done}
      aria-label={(place.done ? 'ביטול הסימון של ' : 'סימון שהיינו ב') + place.name}
      onClick={() => void store.updatePlace(place.id, place.done ? { done: false } : { done: true, visitedAt: place.visitedAt ?? Date.now() })}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5.5 5.5L20 6.5" /></svg>
    </button>
  );
}

export function Stamp({ place }: { place: Place }) {
  if (!place.done) return null;
  return <div className="stamp" aria-hidden="true">היינו{place.visitedAt ? <small>{fmtDate(place.visitedAt)}</small> : null}</div>;
}

export function PlaceLinks({ place }: { place: Place }) {
  return (
    <>
      <a href={mapsUrl(place)} target="_blank" rel="noopener">פתיחה בגוגל מפות</a>
      {place.lat !== null && place.lng !== null && <a href={directionsUrl({ lat: place.lat, lng: place.lng })} target="_blank" rel="noopener">ניווט</a>}
    </>
  );
}

export function PlaceCard({ place, photos }: { place: Place; photos: Photo[] }) {
  const shown = photos.slice(0, 4);
  return (
    <li className={'ticket' + (place.done ? ' done' : '')}>
      <CheckButton place={place} />
      <div className="body">
        <a className="name" href={placeHref(place.id)}>{place.name}</a>
        <div className="meta">
          <span className="tag">{categoryLabel(place.category)}</span>
          {place.area && <span className="tag">{place.area}</span>}
          {place.rating > 0 && <span className="rated" aria-label={place.rating + ' כוכבים'}>{'★'.repeat(place.rating)}</span>}
        </div>
        {place.note && <p className="memo">{place.note}</p>}
        {place.done && place.memoryText && <p className="memo memory">{place.memoryText}</p>}
        {shown.length > 0 && (
          <a className="strip" href={placeHref(place.id)} aria-label={`${photos.length} תמונות מ${place.name}`}>
            {shown.map((p) => <img key={p.id} src={p.url} alt="" loading="lazy" />)}
            {photos.length > shown.length && <span>+{photos.length - shown.length}</span>}
          </a>
        )}
        <div className="row">
          <a className="strong" href={placeHref(place.id)}>{place.done ? 'הזיכרון שלנו' : 'פרטים'}</a>
          <PlaceLinks place={place} />
        </div>
      </div>
      <Stamp place={place} />
    </li>
  );
}
