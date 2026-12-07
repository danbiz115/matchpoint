import { makePlace, newId, type NewPlace, type Photo, type Place, type PlacePatch, type Snapshot, type Store } from './store';

interface PhotoRow { id: string; placeId: string; createdAt: number; blob: Blob }

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
}

/** Everything stays in this browser (IndexedDB). Used until a couple signs in, and in tests. */
export class LocalStore implements Store {
  private db: Promise<IDBDatabase>;
  private snap: Snapshot = { ready: false, places: [], photos: [] };
  private subs = new Set<(s: Snapshot) => void>();

  constructor(name = 'our-places') {
    this.db = new Promise((ok, bad) => {
      const open = indexedDB.open(name, 1);
      open.onupgradeneeded = () => {
        open.result.createObjectStore('places', { keyPath: 'id' });
        open.result.createObjectStore('photos', { keyPath: 'id' });
      };
      open.onsuccess = () => ok(open.result);
      open.onerror = () => bad(open.error);
    });
    void this.load();
  }

  private async os(name: 'places' | 'photos', mode: IDBTransactionMode) {
    return (await this.db).transaction(name, mode).objectStore(name);
  }
  private toPhoto = (r: PhotoRow): Photo => ({ id: r.id, placeId: r.placeId, createdAt: r.createdAt, url: URL.createObjectURL(r.blob) });
  private emit(next: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...next };
    this.subs.forEach((cb) => cb(this.snap));
  }
  private async load() {
    try {
      const places = await req<Place[]>((await this.os('places', 'readonly')).getAll());
      const rows = await req<PhotoRow[]>((await this.os('photos', 'readonly')).getAll());
      this.emit({ ready: true, places, photos: rows.map(this.toPhoto) });
    } catch {
      this.emit({ ready: true });
    }
  }

  subscribe(cb: (s: Snapshot) => void) {
    this.subs.add(cb); cb(this.snap);
    return () => { this.subs.delete(cb); };
  }
  async addPlace(input: NewPlace) {
    const place = makePlace(input);
    await req((await this.os('places', 'readwrite')).put(place));
    this.emit({ places: [...this.snap.places, place] });
    return place;
  }
  async updatePlace(id: string, patch: PlacePatch) {
    const cur = this.snap.places.find((p) => p.id === id);
    if (!cur) return;
    const next = { ...cur, ...patch };
    await req((await this.os('places', 'readwrite')).put(next));
    this.emit({ places: this.snap.places.map((p) => (p.id === id ? next : p)) });
  }
  async deletePlace(id: string) {
    const mine = this.snap.photos.filter((p) => p.placeId === id);
    const photos = await this.os('photos', 'readwrite');
    await Promise.all(mine.map((p) => req(photos.delete(p.id))));
    await req((await this.os('places', 'readwrite')).delete(id));
    mine.forEach((p) => URL.revokeObjectURL(p.url));
    this.emit({ places: this.snap.places.filter((p) => p.id !== id), photos: this.snap.photos.filter((p) => p.placeId !== id) });
  }
  async addPhoto(placeId: string, image: Blob) {
    const row: PhotoRow = { id: newId(), placeId, createdAt: Date.now(), blob: image };
    await req((await this.os('photos', 'readwrite')).put(row));
    this.emit({ photos: [...this.snap.photos, this.toPhoto(row)] });
  }
  async deletePhoto(id: string) {
    await req((await this.os('photos', 'readwrite')).delete(id));
    const gone = this.snap.photos.find((p) => p.id === id);
    if (gone) URL.revokeObjectURL(gone.url);
    this.emit({ photos: this.snap.photos.filter((p) => p.id !== id) });
  }
}
