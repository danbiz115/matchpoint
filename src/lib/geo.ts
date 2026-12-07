export interface LatLng { lat: number; lng: number }
export interface ParsedLoc { lat: number | null; lng: number | null; link: string }

/** Reads a position out of a pasted Google Maps link or a "lat, lng" pair.
 *  Short links (maps.app.goo.gl) carry no position: the link is kept, lat/lng stay null. */
export function parseLoc(input: string): ParsedLoc | null {
  const text = (input || '').trim();
  if (!text) return null;
  const m =
    text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
    text.match(/[?&](?:q|query|ll|sll|destination|daddr|center)=(?:loc:)?(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i) ||
    text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ||
    text.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
  const out: ParsedLoc = { lat: null, lng: null, link: /^https:\/\/\S+$/.test(text) ? text.slice(0, 600) : '' };
  if (m) {
    const lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    if (Math.abs(lat) <= 85 && Math.abs(lng) <= 180) { out.lat = lat; out.lng = lng; }
  }
  return out;
}

interface Linkable { name: string; area: string; lat: number | null; lng: number | null; mapsUrl: string }
export function mapsUrl(p: Linkable): string {
  if (p.mapsUrl) return p.mapsUrl;
  if (p.lat !== null && p.lng !== null) return `https://www.google.com/maps/search/?api=1&query=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + (p.area ? ' ' + p.area : ''));
}
export const directionsUrl = (p: LatLng) => `https://www.google.com/maps/dir/?api=1&destination=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

/* ---------- which country is a pin in ---------- */
interface Ring { a: Float32Array; bb: number[] }
export interface Country { key: string; label: string; rings: Ring[]; bb: number[] }
type RawCountry = { i: string; n: string; r: number[][] };

const A2: Record<string, string> = {};
'840US124CA484MX076BR032AR152CL604PE170CO188CR192CU214DO388JM591PA218EC068BO858UY826GB372IE250FR276DE380IT724ES620PT528NL056BE442LU756CH040AT208DK752SE578NO246FI352IS616PL203CZ703SK348HU642RO100BG300GR196CY792TR191HR705SI688RS499ME008AL807MK070BA233EE428LV440LT804UA643RU268GE051AM031AZ470MT498MD112BY818EG400JO422LB760SY368IQ364IR682SA784AE634QA048BH414KW512OM887YE504MA788TN012DZ434LY356IN144LK524NP764TH704VN116KH418LA104MM458MY702SG360ID608PH156CN392JP410KR158TW496MN398KZ860UZ050BD586PK462MV036AU554NZ242FJ710ZA404KE834TZ231ET800UG646RW516NA072BW716ZW894ZM450MG566NG288GH686SN480MU690SC'
  .replace(/(\d{3})([A-Z]{2})/g, (_, n: string, a: string) => ((A2[n] = a), ''));

/** World-file coordinates are hundredths of a degree, [lng, lat, lng, lat, ...] per ring. */
export function buildCountries(raw: RawCountry[]): Country[] {
  let names: Intl.DisplayNames | null = null;
  try { names = new Intl.DisplayNames(['he'], { type: 'region' }); } catch { /* older browsers: English names */ }
  return raw.map((c) => {
    const id = ('000' + c.i).slice(-3);
    const bb = [999, 999, -999, -999];
    const rings = c.r.map((flat) => {
      const a = new Float32Array(flat.length), rb = [999, 999, -999, -999];
      for (let i = 0; i < flat.length; i += 2) {
        const x = flat[i] / 100, y = flat[i + 1] / 100;
        a[i] = x; a[i + 1] = y;
        rb[0] = Math.min(rb[0], x); rb[1] = Math.min(rb[1], y); rb[2] = Math.max(rb[2], x); rb[3] = Math.max(rb[3], y);
      }
      bb[0] = Math.min(bb[0], rb[0]); bb[1] = Math.min(bb[1], rb[1]); bb[2] = Math.max(bb[2], rb[2]); bb[3] = Math.max(bb[3], rb[3]);
      return { a, bb: rb };
    });
    // Pins around home count once, under the everyday name for it.
    const home = id === '376' || id === '275';
    let label = home ? 'בארץ' : c.n;
    if (!home && A2[id] && names) { try { label = names.of(A2[id]) || c.n; } catch { /* keep */ } }
    return { key: home ? 'home' : id + c.n, label, rings, bb };
  });
}

function inRing(a: Float32Array, x: number, y: number) {
  let inside = false;
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    if (a[i + 1] > y !== a[j + 1] > y && x < ((a[j] - a[i]) * (y - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i]) inside = !inside;
  }
  return inside;
}

/** Smallest enclosing outline wins, so an enclave is not swallowed by its neighbour. */
export function countryAt(countries: Country[], p: LatLng): Country | null {
  let best: Country | null = null, bestArea = Infinity;
  for (const c of countries) {
    if (p.lng < c.bb[0] || p.lng > c.bb[2] || p.lat < c.bb[1] || p.lat > c.bb[3]) continue;
    for (const r of c.rings) {
      const b = r.bb;
      if (p.lng < b[0] || p.lng > b[2] || p.lat < b[1] || p.lat > b[3]) continue;
      const area = (b[2] - b[0]) * (b[3] - b[1]);
      if (area < bestArea && inRing(r.a, p.lng, p.lat)) { best = c; bestArea = area; }
    }
  }
  return best;
}

export function visitedCountries(countries: Country[], pins: (LatLng | null)[]): Country[] {
  const seen = new Set<string>(), out: Country[] = [];
  for (const p of pins) {
    const c = p && countryAt(countries, p);
    if (c && !seen.has(c.key)) { seen.add(c.key); out.push(c); }
  }
  return out;
}

/* ---------- place search (OpenStreetMap's geocoder) ---------- */
export interface SearchHit { label: string; lat: number; lng: number }
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<SearchHit[]> {
  const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=he&q=' + encodeURIComponent(query);
  const res = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('search ' + res.status);
  const rows = (await res.json()) as { display_name?: string; lat?: string; lon?: string }[];
  return rows
    .map((r) => ({ label: String(r.display_name ?? ''), lat: parseFloat(r.lat ?? ''), lng: parseFloat(r.lon ?? '') }))
    .filter((h) => h.label && isFinite(h.lat) && isFinite(h.lng));
}

/* ---------- map tiles: one place to swap the provider ---------- */
export const TILES = {
  url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
};
export const HOME_VIEW = { center: [31.5, 34.95] as [number, number], zoom: 7 };
