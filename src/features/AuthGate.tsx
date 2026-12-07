import { useEffect, useMemo, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { App } from '../App';
import { SupabaseStore } from '../data/supabaseStore';

const JOIN_KEY = 'our-places-join-code';
const ERRORS: Record<string, string> = {
  already_paired: 'החשבון הזה כבר מצומד לזוג.',
  invalid_code: 'הקוד לא נמצא. בדקו שהעתקתם אותו במלואו.',
  couple_full: 'לזוג הזה כבר הצטרפו שני אנשים.',
  not_signed_in: 'צריך להתחבר קודם.',
  'Invalid login credentials': 'האימייל או הסיסמה שגויים.',
  'User already registered': 'כבר יש חשבון עם האימייל הזה. נסו להתחבר.',
};
const explain = (e: { message?: string } | null) => {
  const m = e?.message ?? '';
  const hit = Object.keys(ERRORS).find((k) => m.includes(k));
  return hit ? ERRORS[hit] : 'משהו השתבש. בדקו את החיבור ונסו שוב.';
};

/** An invite link looks like …/#/join/CODE; keep the code through sign-up. */
function rememberInvite() {
  const m = location.hash.match(/^#\/join\/([A-Za-z0-9]{4,20})/);
  if (m) { try { sessionStorage.setItem(JOIN_KEY, m[1].toUpperCase()); } catch { /* private mode */ } location.hash = '#/'; }
}
const invite = () => { try { return sessionStorage.getItem(JOIN_KEY) ?? ''; } catch { return ''; } };

function Shell(props: { children: React.ReactNode }) {
  return (
    <div className="wrap">
      <header><div><h1>המקומות שלנו</h1><p className="sub">כל מה ששניכם רוצים לחוות ביחד, וכל מה שכבר חוויתם, על מפה אחת.</p></div></header>
      {props.children}
    </div>
  );
}

function SignIn({ sb }: { sb: SupabaseClient }) {
  const [mode, setMode] = useState<'in' | 'up'>(invite() ? 'up' : 'in');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg('');
    if (mode === 'in') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg(explain(error));
    } else {
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { display_name: name.trim().slice(0, 60) } } });
      if (error) setMsg(explain(error));
      else if (!data.session) setSent(true);
    }
    setBusy(false);
  }
  if (sent) return <Shell><p className="empty"><b>שלחנו לך מייל</b>לחצו על הקישור במייל כדי לאשר את החשבון, ואז חזרו לכאן והתחברו.</p></Shell>;
  return (
    <Shell>
      {invite() && <p className="note">הוזמנתם להצטרף לזוג. פתחו חשבון או התחברו, והצימוד יושלם מיד אחר כך.</p>}
      <form className="card form" onSubmit={submit}>
        <h3 className="full">{mode === 'in' ? 'התחברות' : 'פתיחת חשבון'}</h3>
        {mode === 'up' && (
          <label className="full">השם שלך
            <input type="text" id="auth-name" value={name} maxLength={60} required autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
          </label>
        )}
        <label className="full">אימייל
          <input type="email" id="auth-email" value={email} required autoComplete="email" dir="ltr" onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="full">סיסמה
          <input type="password" id="auth-password" value={password} required minLength={8} dir="ltr"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {mode === 'up' && <p className="hint full">לפחות 8 תווים.</p>}
        {msg && <p className="hint danger full" role="alert">{msg}</p>}
        <div className="actions full">
          <button className="primary" type="submit" disabled={busy}>{mode === 'in' ? 'התחברות' : 'פתיחת חשבון'}</button>
          <button type="button" className="link" onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setMsg(''); }}>
            {mode === 'in' ? 'אין לי חשבון עדיין' : 'כבר יש לי חשבון'}
          </button>
        </div>
      </form>
    </Shell>
  );
}

function Pairing({ sb, onPaired }: { sb: SupabaseClient; onPaired: () => void }) {
  const [code, setCode] = useState(invite());
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  async function run(fn: 'create_couple' | 'join_couple') {
    setBusy(true); setMsg('');
    const { error } = fn === 'create_couple' ? await sb.rpc('create_couple') : await sb.rpc('join_couple', { code: code.trim() });
    setBusy(false);
    if (error) { setMsg(explain(error)); return; }
    try { sessionStorage.removeItem(JOIN_KEY); } catch { /* ignore */ }
    onPaired();
  }
  return (
    <Shell>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); void run('join_couple'); }}>
        <h3>קיבלתם קוד הזמנה?</h3>
        <label>הקוד מבן או בת הזוג
          <input type="text" id="pair-code" value={code} maxLength={20} dir="ltr" autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />
        </label>
        <div className="actions"><button className="primary" type="submit" disabled={busy || code.trim().length < 4}>הצטרפות לזוג</button></div>
      </form>
      <div className="card stack">
        <h3>מתחילים ראשונים?</h3>
        <p className="hint">פתחו את המרחב המשותף, ותקבלו קוד לשלוח לבן או בת הזוג.</p>
        <div className="actions"><button className="ghost" type="button" disabled={busy} onClick={() => void run('create_couple')}>פתיחת מרחב חדש לשנינו</button></div>
      </div>
      {msg && <p className="hint danger" role="alert">{msg}</p>}
      <div className="actions"><button type="button" className="link" onClick={() => void sb.auth.signOut()}>התנתקות</button></div>
    </Shell>
  );
}

interface Couple { id: string; code: string; members: number; partner: string }

function Paired({ sb, session, couple, reload }: { sb: SupabaseClient; session: Session; couple: Couple; reload: () => void }) {
  const store = useMemo(() => new SupabaseStore(sb, couple.id, session.user.id), [sb, couple.id, session.user.id]);
  useEffect(() => () => store.dispose(), [store]);
  const [copied, setCopied] = useState(false);
  const link = location.href.split('#')[0] + '#/join/' + couple.code;

  // Until the partner joins, watch for them.
  useEffect(() => {
    if (couple.members >= 2) return;
    const ch = sb.channel('members-' + couple.id)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'couple_members' }, reload).subscribe();
    const t = setInterval(reload, 20000);
    return () => { clearInterval(t); void sb.removeChannel(ch); };
  }, [sb, couple.id, couple.members, reload]);

  const top = (
    <>
      {couple.members < 2 && (
        <div className="card stack invite">
          <h3>מחכים לבן או בת הזוג</h3>
          <p className="hint">שלחו את הקישור או את הקוד. אפשר כבר להתחיל להוסיף מקומות.</p>
          <p className="code" dir="ltr">{couple.code}</p>
          <div className="actions">
            <button type="button" className="ghost" onClick={() => { navigator.clipboard.writeText(link).then(() => setCopied(true), () => setCopied(false)); }}>
              {copied ? 'הקישור הועתק' : 'העתקת קישור ההזמנה'}
            </button>
          </div>
          <p className="hint" dir="ltr">{link}</p>
        </div>
      )}
    </>
  );
  const foot = (
    <p className="hint account">
      {couple.partner ? `מצומדים עם ${couple.partner}. ` : ''}מחוברים בתור {session.user.email}.{' '}
      <button type="button" className="link" onClick={() => void sb.auth.signOut()}>התנתקות</button>
    </p>
  );
  return <App store={store} top={top} foot={foot} />;
}

export function AuthGate({ sb }: { sb: SupabaseClient }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [couple, setCouple] = useState<Couple | null | undefined>(undefined);
  const [tick, setTick] = useState(0);
  const reload = useMemo(() => () => setTick((n) => n + 1), []);

  useEffect(() => {
    rememberInvite();
    void sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) { setCouple(undefined); return; }
    let live = true;
    (async () => {
      const meta = session!.user.user_metadata as { display_name?: string } | undefined;
      await sb.from('profiles').upsert({ id: uid, display_name: String(meta?.display_name ?? '').slice(0, 60) }, { onConflict: 'id', ignoreDuplicates: true });
      const mine = await sb.from('couple_members').select('couple_id').eq('user_id', uid).maybeSingle();
      if (!live) return;
      const id = (mine.data as { couple_id: string } | null)?.couple_id;
      if (!id) { setCouple(null); return; }
      const [c, members] = await Promise.all([
        sb.from('couples').select('invite_code').eq('id', id).maybeSingle(),
        sb.from('couple_members').select('user_id').eq('couple_id', id),
      ]);
      const others = ((members.data ?? []) as { user_id: string }[]).filter((m) => m.user_id !== uid);
      let partner = '';
      if (others[0]) {
        const p = await sb.from('profiles').select('display_name').eq('id', others[0].user_id).maybeSingle();
        partner = (p.data as { display_name: string } | null)?.display_name ?? '';
      }
      if (live) setCouple({ id, code: (c.data as { invite_code: string } | null)?.invite_code ?? '', members: (members.data ?? []).length, partner });
    })();
    return () => { live = false; };
  }, [sb, uid, tick]);

  if (session === undefined || (session && couple === undefined)) return <Shell><p className="empty">טוענים…</p></Shell>;
  if (!session) return <SignIn sb={sb} />;
  if (!couple) return <Pairing sb={sb} onPaired={reload} />;
  return <Paired sb={sb} session={session} couple={couple} reload={reload} />;
}
