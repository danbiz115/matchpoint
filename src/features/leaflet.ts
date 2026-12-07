import L from 'leaflet';
import { HOME_VIEW, TILES } from '../lib/geo';
import type { Category } from '../data/store';

export function createMap(el: HTMLElement): L.Map {
  const map = L.map(el, { worldCopyJump: true }).setView(HOME_VIEW.center, HOME_VIEW.zoom);
  L.tileLayer(TILES.url, { attribution: TILES.attribution, maxZoom: TILES.maxZoom }).addTo(map);
  return map;
}

/** Pins are built as DOM nodes, never HTML strings: names and photo URLs are user data. */
export function pinIcon(o: { category?: Category; done?: boolean; photo?: string; selected?: boolean; draft?: boolean }): L.DivIcon {
  const el = document.createElement('div');
  el.className = ['pin', o.category === 'food' ? 'food' : '', o.done ? 'done' : '', o.photo ? 'has-photo' : '', o.selected ? 'sel' : '', o.draft ? 'draft' : '']
    .filter(Boolean).join(' ');
  if (o.photo) {
    const img = document.createElement('img');
    img.src = o.photo; img.alt = '';
    el.appendChild(img);
  } else if (o.done) el.textContent = '✓';
  const size = o.photo ? 46 : 24;
  return L.divIcon({ html: el, className: 'pin-wrap', iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
}
