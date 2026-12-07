import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildCountries, countryAt, mapsUrl, parseLoc, visitedCountries } from './geo';

describe('parseLoc', () => {
  it('prefers the place position over the viewport in a full Google Maps link', () => {
    const p = parseLoc('https://www.google.com/maps/place/X/@31.5,35.1,15z/data=!3m1!4b1!8m2!3d31.46!4d35.39');
    expect(p).toMatchObject({ lat: 31.46, lng: 35.39 });
    expect(p!.link).toMatch(/^https:/);
  });
  it('reads the viewport when there is no place marker', () => {
    expect(parseLoc('https://www.google.com/maps/@48.8584,2.2945,17z')).toMatchObject({ lat: 48.8584, lng: 2.2945 });
  });
  it('reads query coordinates and plain pairs', () => {
    expect(parseLoc('https://maps.google.com/?q=32.08,34.78')).toMatchObject({ lat: 32.08, lng: 34.78 });
    expect(parseLoc('31.777, 35.234')).toMatchObject({ lat: 31.777, lng: 35.234, link: '' });
  });
  it('keeps a short link but finds no position in it', () => {
    expect(parseLoc('https://maps.app.goo.gl/AbCd123')).toEqual({ lat: null, lng: null, link: 'https://maps.app.goo.gl/AbCd123' });
  });
  it('rejects free text, empty input and out-of-range numbers', () => {
    expect(parseLoc('  ')).toBeNull();
    expect(parseLoc('עין גדי')).toEqual({ lat: null, lng: null, link: '' });
    expect(parseLoc('95, 200')).toMatchObject({ lat: null, lng: null });
  });
});

describe('mapsUrl', () => {
  const base = { name: 'מקום', area: 'עיר', lat: null, lng: null, mapsUrl: '' };
  it('uses the saved link, then coordinates, then a name search', () => {
    expect(mapsUrl({ ...base, mapsUrl: 'https://maps.app.goo.gl/x' })).toBe('https://maps.app.goo.gl/x');
    expect(mapsUrl({ ...base, lat: 1.5, lng: 2.5 })).toContain('query=1.500000,2.500000');
    expect(mapsUrl(base)).toContain(encodeURIComponent('מקום עיר'));
  });
});

describe('countries', () => {
  const countries = buildCountries(JSON.parse(readFileSync('public/world.json', 'utf8')));
  it('finds the country under a pin', () => {
    expect(countryAt(countries, { lat: 41.9, lng: 12.5 })?.key).toContain('Italy');
    expect(countryAt(countries, { lat: 32.08, lng: 34.78 })?.key).toBe('home');
    expect(countryAt(countries, { lat: 0, lng: -30 })).toBeNull();
  });
  it('does not let a surrounding country swallow an enclave', () => {
    expect(countryAt(countries, { lat: -29.6, lng: 28.2 })?.key).toContain('Lesotho');
  });
  it('counts each visited country once', () => {
    const seen = visitedCountries(countries, [{ lat: 41.9, lng: 12.5 }, { lat: 45.46, lng: 9.19 }, { lat: 48.86, lng: 2.35 }, null]);
    expect(seen).toHaveLength(2);
  });
});
