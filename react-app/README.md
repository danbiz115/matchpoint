# המקומות שלנו

A couples' app: keep a shared list of places to experience together (restaurants, trips, parks,
attractions), check them off, and keep the memory (photos, notes, rating) on a pin on a real map.

## Status

- **Phase 1 (done):** the app itself, storing everything on the device (IndexedDB).
- **Phase 2 (next):** accounts, pairing two people with an invite code, shared data and photos (Supabase).
- **Phase 3:** deployment, installable PWA, import from the earlier prototype.

## Run

```
npm install
npm run dev        # develop
npm test           # unit tests
npm run build && npm run e2e   # browser test over the built app
```

## Layout

- `src/data/` `store.ts` is the one data interface; `localStore.ts` implements it on the device.
- `src/lib/` map-link parsing, country lookup (`public/world.json`), place search, image shrinking.
- `src/features/` screens: list, place (memory + gallery), map, location picker.

Map tiles and place search come from OpenStreetMap; the provider is set in `TILES` in `src/lib/geo.ts`.
