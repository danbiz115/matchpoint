// Local stand-in for the hosting: serves the page and runs the same api/ routes against an in-memory store.
// Usage: APP_CODE=some-code node dev/server.js [port]
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), port = Number(process.argv[2]) || 3000;

// A tiny imitation of the store's REST interface: just the commands the routes use.
const data = new Map();
const fake = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c)).on('end', () => {
    const [cmd, key, ...a] = JSON.parse(raw);
    const hash = () => { if (!data.has(key)) data.set(key, new Map()); return data.get(key); };
    let result = null;
    if (cmd === 'HGETALL') result = data.has(key) ? [...data.get(key)].flat() : [];
    else if (cmd === 'HGET') result = data.has(key) ? data.get(key).get(a[0]) ?? null : null;
    else if (cmd === 'HSET') { hash().set(a[0], a[1]); result = 1; }
    else if (cmd === 'HDEL') result = data.has(key) && data.get(key).delete(a[0]) ? 1 : 0;
    else if (cmd === 'HLEN') result = data.has(key) ? data.get(key).size : 0;
    else if (cmd === 'GET') result = data.get(key) ?? null;
    else if (cmd === 'SET') { data.set(key, a[0]); result = 'OK'; }
    else if (cmd === 'DEL') result = [key, ...a].filter((k) => data.delete(k)).length;
    else if (cmd === 'INCR') { data.set(key, (Number(data.get(key)) || 0) + 1); result = data.get(key); }
    else if (cmd === 'EXPIRE') result = 1;
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ result }));
  });
});

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript' };
fake.listen(0, '127.0.0.1', () => {
  if (!process.env.NO_STORE) { process.env.KV_REST_API_URL = 'http://127.0.0.1:' + fake.address().port; process.env.KV_REST_API_TOKEN = 'local'; }
  http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    const m = url.pathname.match(/^\/api\/(login|items|photo)$/);
    if (m) return require('../api/' + m[1])(req, res);
    const file = path.join(root, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!file.startsWith(root) || !TYPES[path.extname(file)] || /^\/(api|dev|react-app)\//.test(url.pathname) || !fs.existsSync(file)) { res.statusCode = 404; return res.end('not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)]); fs.createReadStream(file).pipe(res);
  }).listen(port, () => console.log('http://localhost:' + port));
});
