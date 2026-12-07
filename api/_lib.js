// Shared helpers for the API routes. Files that start with "_" are not served as routes.
const crypto = require('crypto');

const CATS = ['food', 'trip'];
const MAX_ITEMS = 500, MAX_PHOTOS = 12, MAX_NOTES = 30;

function store() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ''), token } : null;
}
// One Redis command over the Upstash REST API, e.g. redis('HGET', 'items:food', id).
async function redis(...cmd) {
  const s = store();
  const r = await fetch(s.url, { method: 'POST', headers: { Authorization: 'Bearer ' + s.token, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('store: ' + (j.error || r.status));
  return j.result;
}

// The pass code the two of us type. Too short or missing means the site stays closed.
function passCode() {
  const c = process.env.APP_CODE || '';
  return c.length >= 6 ? c : null;
}
function sessionValue() {
  return crypto.createHmac('sha256', passCode()).update('our-places-session-v1').digest('hex');
}
function same(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function cookie(req, name) {
  const m = ('; ' + (req.headers.cookie || '')).match(new RegExp('; ' + name + '=([^;]*)'));
  return m ? m[1] : '';
}
function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
// A browser only sends our cookie along with a request made by our own page.
function sameSite(req) {
  const o = req.headers.origin;
  if (!o) return true;
  try { return new URL(o).host === req.headers.host; } catch (e) { return false; }
}
// Every route starts here. Answers 503 / 403 / 401 itself and returns false when the caller may not go on.
function allowed(req, res, needSession) {
  if (!passCode() || !store()) { send(res, 503, { error: 'setup' }); return false; }
  if (req.method !== 'GET' && !sameSite(req)) { send(res, 403, { error: 'origin' }); return false; }
  if (needSession && !same(cookie(req, 'session'), sessionValue())) { send(res, 401, { error: 'auth' }); return false; }
  return true;
}
async function body(req, limit) {
  if (req.body !== undefined) return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw new Error('too large'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function query(req) { return new URL(req.url, 'http://x').searchParams; }

const isPhotoId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/.test(v);
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v, lim) => (typeof v === 'number' && isFinite(v) && Math.abs(v) <= lim ? v : null);
// The same shape the page keeps; anything else a client sends is dropped.
function cleanItem(d) {
  let lat = num(d.lat, 85), lng = num(d.lng, 180);
  if (lat === null || lng === null) lat = lng = null;
  const link = str(d.link, 600);
  return {
    name: str(d.name, 80), area: str(d.area, 40), kind: str(d.kind, 40), memo: str(d.memo, 200),
    done: d.done === true, doneAt: Number(d.doneAt) || 0, createdAt: Number(d.createdAt) || 0,
    rating: Math.max(0, Math.min(5, Math.round(Number(d.rating) || 0))),
    lat, lng, link: /^https:\/\//.test(link) ? link : '',
    photos: (Array.isArray(d.photos) ? d.photos : []).filter(isPhotoId).slice(0, MAX_PHOTOS),
    notes: (Array.isArray(d.notes) ? d.notes : []).slice(0, MAX_NOTES)
      .map((n) => ({ t: str(n && n.t, 500), by: str(n && n.by, 30), at: Number(n && n.at) || 0 })).filter((n) => n.t.trim())
  };
}

module.exports = { CATS, MAX_ITEMS, redis, passCode, sessionValue, same, send, allowed, body, query, isPhotoId, cleanItem, crypto };
