import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { LocalStore } from './localStore';
import { photosOf, type Snapshot } from './store';

function watch(store: LocalStore) {
  const box: { snap: Snapshot } = { snap: { ready: false, places: [], photos: [] } };
  store.subscribe((s) => { box.snap = s; });
  return box;
}
const ready = (box: { snap: Snapshot }) => new Promise<void>((ok) => { const t = setInterval(() => { if (box.snap.ready) { clearInterval(t); ok(); } }, 5); });

describe('LocalStore', () => {
  it('adds, updates and keeps several photos per place', async () => {
    const store = new LocalStore('t1'), box = watch(store);
    await ready(box);
    const p = await store.addPlace({ name: '  מקום  ', category: 'trip', lat: 31.4, lng: 35.3, mapsUrl: 'javascript:alert(1)' });
    expect(p.name).toBe('מקום');
    expect(p.mapsUrl).toBe('');
    await store.updatePlace(p.id, { done: true, rating: 4 });
    for (let i = 0; i < 3; i++) await store.addPhoto(p.id, new Blob(['x' + i], { type: 'image/jpeg' }));
    expect(box.snap.places[0]).toMatchObject({ done: true, rating: 4 });
    expect(photosOf(box.snap, p.id)).toHaveLength(3);
    await store.deletePhoto(box.snap.photos[0].id);
    expect(photosOf(box.snap, p.id)).toHaveLength(2);
  });

  it('survives a reload and removes a place together with its photos', async () => {
    const a = new LocalStore('t2'), boxA = watch(a);
    await ready(boxA);
    const keep = await a.addPlace({ name: 'נשאר', category: 'food' });
    const drop = await a.addPlace({ name: 'נמחק', category: 'park' });
    await a.addPhoto(keep.id, new Blob(['k']));
    await a.addPhoto(drop.id, new Blob(['d']));
    await a.deletePlace(drop.id);

    const b = new LocalStore('t2'), boxB = watch(b);
    await ready(boxB);
    expect(boxB.snap.places.map((p) => p.name)).toEqual(['נשאר']);
    expect(boxB.snap.photos).toHaveLength(1);
    expect(boxB.snap.photos[0].placeId).toBe(keep.id);
  });
});
