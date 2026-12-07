import { describe, expect, it } from 'vitest';
import { patchRow, photoPath, toPlace, type PlaceRow } from './rows';

const row: PlaceRow = {
  id: 'p1', couple_id: 'c1', category: 'trip', name: 'מקום', area: 'צפון', note: '', lat: 32.9, lng: 35.5,
  maps_url: 'https://maps.app.goo.gl/x', done: true, visited_at: '2026-05-01T10:00:00Z', rating: 4, memory_text: 'היה טוב',
  created_at: '2026-04-01T08:00:00Z',
};

describe('row mapping', () => {
  it('turns a database row into a place', () => {
    expect(toPlace(row)).toMatchObject({ id: 'p1', category: 'trip', lat: 32.9, lng: 35.5, done: true, rating: 4, visitedAt: Date.parse(row.visited_at!) });
  });
  it('distrusts what the row carries', () => {
    const p = toPlace({ ...row, category: 'weird', maps_url: 'javascript:alert(1)', lat: 1, lng: null, rating: 99, visited_at: 'nonsense' });
    expect(p).toMatchObject({ category: 'other', mapsUrl: '', lat: null, lng: null, rating: 5, visitedAt: null });
  });
  it('sends only the changed columns', () => {
    expect(patchRow({ done: true, visitedAt: 0 })).toEqual({ done: true, visited_at: null });
    expect(patchRow({ memoryText: 'x' })).toEqual({ memory_text: 'x' });
    expect(patchRow({ lat: null, lng: null })).toEqual({ lat: null, lng: null });
  });
  it('keeps photos under the couple folder the storage rules check', () => {
    expect(photoPath('c1', 'p1', 'f1')).toBe('c1/p1/f1.jpg');
  });
});
