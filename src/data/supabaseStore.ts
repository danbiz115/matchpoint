import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { newPlaceRow, patchRow, photoPath, toPlace, type PhotoRow, type PlaceRow } from './rows';
import { makePlace, newId, type NewPlace, type Photo, type PlacePatch, type Snapshot, type Store } from './store';

const BUCKET = 'photos';
const URL_TTL = 3600; // seconds a signed photo link stays valid
const URL_FRESH = 45 * 60 * 1000; // re-sign before it expires

/** The couple's shared data: rows in Postgres, photos in private storage, live updates between the two. */
export class SupabaseStore implements Store {
  private snap: Snapshot = { ready: false, places: [], photos: [] };
  private subs = new Set<(s: Snapshot) => void>();
  private urls = new Map<string, { url: string; at: number }>();
  private channel: RealtimeChannel;
  private timer: ReturnType<typeof setInterval>;
  private pending: ReturnType<typeof setTimeout> | null = null;

  constructor(private sb: SupabaseClient, private coupleId: string, private userId: string) {
    void this.refresh();
    const soon = () => { if (this.pending) clearTimeout(this.pending); this.pending = setTimeout(() => void this.refresh(), 250); };
    this.channel = sb.channel('couple-' + coupleId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'places' }, soon)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'place_photos' }, soon)
      .subscribe();
    this.timer = setInterval(() => void this.refresh(), URL_FRESH / 2);
  }
  dispose() {
    clearInterval(this.timer);
    if (this.pending) clearTimeout(this.pending);
    void this.sb.removeChannel(this.channel);
    this.subs.clear();
  }

  private emit(next: Partial<Snapshot>) {
    this.snap = { ...this.snap, ...next };
    this.subs.forEach((cb) => cb(this.snap));
  }
  subscribe(cb: (s: Snapshot) => void) {
    this.subs.add(cb); cb(this.snap);
    return () => { this.subs.delete(cb); };
  }

  private async sign(paths: string[]) {
    const now = Date.now();
    const need = paths.filter((p) => { const u = this.urls.get(p); return !u || now - u.at > URL_FRESH; });
    if (!need.length) return;
    const { data } = await this.sb.storage.from(BUCKET).createSignedUrls(need, URL_TTL);
    for (const d of data ?? []) if (d.path && d.signedUrl) this.urls.set(d.path, { url: d.signedUrl, at: now });
  }
  private async refresh() {
    try {
      const [pl, ph] = await Promise.all([
        this.sb.from('places').select('*').eq('couple_id', this.coupleId),
        this.sb.from('place_photos').select('*').eq('couple_id', this.coupleId),
      ]);
      if (pl.error || ph.error) throw pl.error ?? ph.error;
      const rows = (ph.data ?? []) as PhotoRow[];
      await this.sign(rows.map((r) => r.storage_path));
      const photos: Photo[] = rows
        .filter((r) => this.urls.has(r.storage_path))
        .map((r) => ({ id: r.id, placeId: r.place_id, createdAt: Date.parse(r.created_at) || 0, url: this.urls.get(r.storage_path)!.url }));
      this.emit({ ready: true, places: ((pl.data ?? []) as PlaceRow[]).map(toPlace), photos, problem: null });
    } catch {
      this.emit({ ready: true, problem: 'load' });
    }
  }
  private failed() { this.emit({ problem: 'save' }); void this.refresh(); }

  async addPlace(input: NewPlace) {
    const place = makePlace(input);
    this.emit({ places: [...this.snap.places, place] });
    const { error } = await this.sb.from('places').insert(newPlaceRow(place, this.coupleId, this.userId));
    if (error) { this.failed(); throw error; }
    return place;
  }
  async updatePlace(id: string, patch: PlacePatch) {
    this.emit({ places: this.snap.places.map((p) => (p.id === id ? { ...p, ...patch } : p)) });
    const { error } = await this.sb.from('places').update(patchRow(patch)).eq('id', id);
    if (error) this.failed();
  }
  async deletePlace(id: string) {
    const paths = await this.pathsOf('place_id', id);
    const { error } = await this.sb.from('places').delete().eq('id', id);
    if (error) { this.failed(); return; }
    if (paths.length) await this.sb.storage.from(BUCKET).remove(paths);
    this.emit({ places: this.snap.places.filter((p) => p.id !== id), photos: this.snap.photos.filter((p) => p.placeId !== id) });
  }
  async addPhoto(placeId: string, image: Blob) {
    const id = newId(), path = photoPath(this.coupleId, placeId, id);
    const up = await this.sb.storage.from(BUCKET).upload(path, image, { contentType: 'image/jpeg' });
    if (up.error) { this.failed(); throw up.error; }
    const { error } = await this.sb.from('place_photos').insert({ id, place_id: placeId, couple_id: this.coupleId, storage_path: path, created_by: this.userId });
    if (error) { await this.sb.storage.from(BUCKET).remove([path]); this.failed(); throw error; }
    await this.refresh();
  }
  async deletePhoto(id: string) {
    const paths = await this.pathsOf('id', id);
    const { error } = await this.sb.from('place_photos').delete().eq('id', id);
    if (error) { this.failed(); return; }
    if (paths.length) await this.sb.storage.from(BUCKET).remove(paths);
    this.emit({ photos: this.snap.photos.filter((p) => p.id !== id) });
  }
  private async pathsOf(column: 'id' | 'place_id', value: string): Promise<string[]> {
    const { data } = await this.sb.from('place_photos').select('storage_path').eq(column, value);
    return ((data ?? []) as { storage_path: string }[]).map((r) => r.storage_path);
  }
}
