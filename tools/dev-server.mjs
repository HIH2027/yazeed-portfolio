// Local test server: serves the static site and runs /api/*.js like Vercel does.
// Usage: set the same environment variables as on Vercel, then:  node tools/dev-server.mjs  → http://localhost:8790/admin/
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    const name = u.pathname.slice(5).replace(/[^a-z]/g, '');
    const f = path.join(root, 'api', name + '.js');
    if (!name || name.startsWith('_') || !fs.existsSync(f)) { res.statusCode = 404; return res.end('not found'); }
    try { await require(f)(req, res); } catch (e) { console.error(e); res.statusCode = 500; res.end('error'); }
    return;
  }
  let p = path.join(root, decodeURIComponent(u.pathname));
  if (!p.startsWith(root)) { res.statusCode = 403; return res.end(); }
  if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html');
  if (!fs.existsSync(p)) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('Content-Type', types[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
}).listen(8790, '127.0.0.1', () => console.log('http://localhost:8790/admin/'));
