import type { Category, NewPlace, Place, PlacePatch } from './store';

/** Shapes of the database rows (see supabase/migrations). */
export interface PlaceRow {
  id: string; couple_id: string; category: string; name: string; area: string; note: string;
  lat: number | null; lng: number | null; maps_url: string; done: boolean; visited_at: string | null;
  rating: number; memory_text: string; created_at: string;
}
export interface PhotoRow { id: string; place_id: string; couple_id: string; storage_path: string; created_at: string }

const CATS: Category[] = ['food', 'trip', 'park', 'attraction', 'other'];
const time = (v: string | null) => { const t = v ? Date.parse(v) : NaN; return isFinite(t) ? t : null; };

export function toPlace(r: PlaceRow): Place {
  const located = typeof r.lat === 'number' && typeof r.lng === 'number';
  return {
    id: r.id, category: CATS.includes(r.category as Category) ? (r.category as Category) : 'other',
    name: r.name, area: r.area ?? '', note: r.note ?? '',
    lat: located ? r.lat : null, lng: located ? r.lng : null,
    // Rows come from the other partner too: only ever link to https.
    mapsUrl: /^https:\/\//.test(r.maps_url ?? '') ? r.maps_url : '',
    done: !!r.done, visitedAt: time(r.visited_at), rating: Math.max(0, Math.min(5, r.rating | 0)),
    memoryText: r.memory_text ?? '', createdAt: time(r.created_at) ?? 0,
  };
}

export function newPlaceRow(p: Place, coupleId: string, userId: string) {
  return {
    id: p.id, couple_id: coupleId, created_by: userId, category: p.category, name: p.name, area: p.area, note: p.note,
    lat: p.lat, lng: p.lng, maps_url: p.mapsUrl, created_at: new Date(p.createdAt).toISOString(),
  };
}

/** Only the fields present in the patch are sent, so partners editing different fields do not overwrite each other. */
export function patchRow(patch: PlacePatch): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const map: [keyof PlacePatch, string][] = [
    ['category', 'category'], ['name', 'name'], ['area', 'area'], ['note', 'note'], ['lat', 'lat'], ['lng', 'lng'],
    ['mapsUrl', 'maps_url'], ['done', 'done'], ['rating', 'rating'], ['memoryText', 'memory_text'],
  ];
  for (const [k, col] of map) if (k in patch) out[col] = patch[k];
  if ('visitedAt' in patch) out.visited_at = patch.visitedAt ? new Date(patch.visitedAt).toISOString() : null;
  return out;
}

export const photoPath = (coupleId: string, placeId: string, photoId: string) => `${coupleId}/${placeId}/${photoId}.jpg`;
export type { NewPlace };
