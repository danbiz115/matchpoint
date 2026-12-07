// POST { code }: checks the pass code and hands back the session cookie. GET: says whether this browser is already in.
const { redis, passCode, sessionValue, same, send, allowed, body } = require('./_lib');

module.exports = async (req, res) => {
  try {
    if (req.method === 'GET') { if (allowed(req, res, true)) send(res, 200, { ok: true }); return; }
    if (req.method !== 'POST') return send(res, 405, { error: 'method' });
    if (!allowed(req, res, false)) return;
    const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim().slice(0, 60);
    const tries = await redis('INCR', 'login:' + ip);
    if (tries === 1) await redis('EXPIRE', 'login:' + ip, 600);
    if (tries > 10) return send(res, 429, { error: 'wait' });
    const b = await body(req, 2000);
    if (typeof b.code !== 'string' || !same(b.code.trim(), passCode())) return send(res, 401, { error: 'code' });
    await redis('DEL', 'login:' + ip);
    res.setHeader('Set-Cookie', 'session=' + sessionValue() + '; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax');
    send(res, 200, { ok: true });
  } catch (e) { send(res, 500, { error: 'server' }); }
};
