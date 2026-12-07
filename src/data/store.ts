export type Category = 'food' | 'trip' | 'park' | 'attraction' | 'other';

export const CATEGORIES: { id: Category; label: string; one: string }[] = [
  { id: 'food', label: 'מסעדות', one: 'מסעדה' },
  { id: 'trip', label: 'טיולים', one: 'טיול' },
  { id: 'park', label: 'פארקים', one: 'פארק' },
  { id: 'attraction', label: 'אטרקציות', one: 'אטרקציה' },
  { id: 'other', label: 'אחר', one: 'מקום' },
];
export const categoryLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)?.one ?? 'מקום';

export interface Place {
  id: string;
  category: Category;
  name: string;
  area: string;
  note: string;
  lat: number | null;
  lng: number | null;
  mapsUrl: string;
  done: boolean;
  visitedAt: number | null;
  rating: number;
  memoryText: string;
  createdAt: number;
}

export interface Photo {
  id: string;
  placeId: string;
  createdAt: number;
  /** Something an <img> can show: an object URL locally, a signed URL from the backend. */
  url: string;
}

export interface Snapshot {
  ready: boolean;
  places: Place[];
  photos: Photo[];
  /** Set when the shared data could not be loaded or a change could not be saved. */
  problem?: 'load' | 'save' | null;
}

export type NewPlace = Pick<Place, 'category' | 'name'> & Partial<Pick<Place, 'area' | 'note' | 'lat' | 'lng' | 'mapsUrl'>>;
export type PlacePatch = Partial<Omit<Place, 'id' | 'createdAt'>>;

/** One interface, two implementations: on-device (demo, tests) and the shared backend. */
export interface Store {
  subscribe(cb: (s: Snapshot) => void): () => void;
  addPlace(input: NewPlace): Promise<Place>;
  updatePlace(id: string, patch: PlacePatch): Promise<void>;
  deletePlace(id: string): Promise<void>;
  addPhoto(placeId: string, image: Blob): Promise<void>;
  deletePhoto(id: string): Promise<void>;
  dispose?(): void;
}

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);

export function makePlace(input: NewPlace): Place {
  const hasLoc = typeof input.lat === 'number' && typeof input.lng === 'number';
  return {
    id: newId(), category: input.category, name: input.name.trim().slice(0, 80),
    area: (input.area ?? '').trim().slice(0, 60), note: (input.note ?? '').trim().slice(0, 300),
    lat: hasLoc ? input.lat! : null, lng: hasLoc ? input.lng! : null,
    mapsUrl: /^https:\/\//.test(input.mapsUrl ?? '') ? input.mapsUrl!.slice(0, 600) : '',
    done: false, visitedAt: null, rating: 0, memoryText: '', createdAt: Date.now(),
  };
}

export const photosOf = (s: Snapshot, placeId: string) =>
  s.photos.filter((p) => p.placeId === placeId).sort((a, b) => a.createdAt - b.createdAt);
