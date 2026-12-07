import type { Store } from './data/store';
import { StoreCtx, useRoute, useSnapshot } from './features/context';
import { ListView } from './features/ListView';
import { MapView } from './features/MapView';
import { PlaceView } from './features/PlaceView';

export function App({ store, top, foot, demo }: { store: Store; top?: React.ReactNode; foot?: React.ReactNode; demo?: boolean }) {
  const snap = useSnapshot(store);
  const route = useRoute();
  const total = snap.places.length, done = snap.places.filter((p) => p.done).length;

  return (
    <StoreCtx.Provider value={store}>
      <div className="wrap">
        <header>
          <div>
            <h1>המקומות שלנו</h1>
            <p className="sub">כל מה שאנחנו רוצים לחוות ביחד, וכל מה שכבר חווינו. מוסיפים, הולכים, מסמנים וי ושומרים את הזיכרון במקום שבו הוא קרה.</p>
          </div>
          <div className="count" aria-live="polite"><b>{done}/{total}</b><span>היינו</span></div>
        </header>
        <div className="bar" aria-hidden="true"><i style={{ width: total ? (done / total) * 100 + '%' : 0 }} /></div>
        <nav aria-label="תצוגות">
          <a href="#/" aria-current={route.view !== 'map' ? 'page' : undefined}>הרשימה</a>
          <a href="#/map" aria-current={route.view === 'map' ? 'page' : undefined}>המפה</a>
        </nav>
        {demo && <p className="note">גרסת הדגמה: הכול נשמר רק במכשיר הזה, בלי חשבון ובלי סנכרון בין בני הזוג.</p>}
        {snap.problem === 'load' && <p className="note" role="alert">לא מצליחים לטעון את הנתונים המשותפים. בדקו את החיבור ורעננו את העמוד.</p>}
        {snap.problem === 'save' && <p className="note" role="alert">השינוי האחרון לא נשמר. בדקו את החיבור ונסו שוב.</p>}
        {top}
        {route.view === 'list' && <ListView snap={snap} />}
        {route.view === 'map' && <MapView snap={snap} />}
        {route.view === 'place' && <PlaceView snap={snap} id={route.id} />}
        {foot}
      </div>
    </StoreCtx.Provider>
  );
}
