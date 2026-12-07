// Photos from visits. POST { data: base64 JPEG }: stores one and answers its id. GET ?id=: the image. DELETE ?id=.
const { redis, send, allowed, body, query, isPhotoId, crypto } = require('./_lib');
const MAX_BYTES = 600000;

module.exports = async (req, res) => {
  try {
    if (!allowed(req, res, true)) return;
    if (req.method === 'POST') {
      const b = await body(req, 1000000);
      if (typeof b.data !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(b.data)) return send(res, 400, { error: 'bad' });
      const buf = Buffer.from(b.data, 'base64');
      if (buf.length > MAX_BYTES) return send(res, 413, { error: 'large' });
      if (buf.length < 100 || buf[0] !== 0xff || buf[1] !== 0xd8) return send(res, 400, { error: 'bad' });
      const id = crypto.randomBytes(12).toString('hex');
      await redis('SET', 'photo:' + id, buf.toString('base64'));
      return send(res, 200, { id });
    }
    const id = query(req).get('id');
    if (!isPhotoId(id)) return send(res, 400, { error: 'bad' });
    if (req.method === 'GET') {
      const data = await redis('GET', 'photo:' + id);
      if (!data) return send(res, 404, { error: 'gone' });
      res.statusCode = 200;
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=31536000, immutable');
      return res.end(Buffer.from(data, 'base64'));
    }
    if (req.method === 'DELETE') { await redis('DEL', 'photo:' + id); return send(res, 200, { ok: true }); }
    send(res, 405, { error: 'method' });
  } catch (e) { send(res, 500, { error: 'server' }); }
};
