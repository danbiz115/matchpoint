// The two shared lists. GET: both lists. POST { cat, id?, data }: add a place, or change fields of one. DELETE ?cat=&id=.
const { CATS, MAX_ITEMS, redis, send, allowed, body, query, cleanItem, crypto } = require('./_lib');

module.exports = async (req, res) => {
  try {
    if (!allowed(req, res, true)) return;
    if (req.method === 'GET') {
      const out = {};
      for (const cat of CATS) {
        const flat = (await redis('HGETALL', 'items:' + cat)) || [];
        out[cat] = [];
        for (let i = 0; i < flat.length; i += 2) {
          try { out[cat].push(Object.assign(cleanItem(JSON.parse(flat[i + 1])), { id: flat[i] })); } catch (e) {}
        }
      }
      return send(res, 200, out);
    }
    if (req.method === 'POST') {
      const b = await body(req, 100000);
      if (!CATS.includes(b.cat) || !b.data || typeof b.data !== 'object') return send(res, 400, { error: 'bad' });
      const key = 'items:' + b.cat;
      let id = b.id, cur = {};
      if (id !== undefined) {
        if (typeof id !== 'string' || !/^[a-f0-9]{16}$/.test(id)) return send(res, 400, { error: 'bad' });
        const raw = await redis('HGET', key, id);
        if (!raw) return send(res, 404, { error: 'gone' });
        cur = JSON.parse(raw);
      } else {
        if ((await redis('HLEN', key)) >= MAX_ITEMS) return send(res, 409, { error: 'full' });
        id = crypto.randomBytes(8).toString('hex');
      }
      const item = cleanItem(Object.assign({}, cur, b.data));
      if (!item.name.trim()) return send(res, 400, { error: 'name' });
      await redis('HSET', key, id, JSON.stringify(item));
      return send(res, 200, { id });
    }
    if (req.method === 'DELETE') {
      const q = query(req), cat = q.get('cat'), id = q.get('id') || '';
      if (!CATS.includes(cat) || !/^[a-f0-9]{16}$/.test(id)) return send(res, 400, { error: 'bad' });
      const raw = await redis('HGET', 'items:' + cat, id);
      if (raw) {
        const photos = cleanItem(JSON.parse(raw)).photos;
        if (photos.length) await redis('DEL', ...photos.map((p) => 'photo:' + p));
        await redis('HDEL', 'items:' + cat, id);
      }
      return send(res, 200, { ok: true });
    }
    send(res, 405, { error: 'method' });
  } catch (e) { send(res, 500, { error: 'server' }); }
};
