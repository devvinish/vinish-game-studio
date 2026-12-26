// A small local server for the studio: node serve.mjs, or PORT=9000 node serve.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const ROOT = import.meta.dirname, PORT = +(process.env.PORT || 8800);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4' };
http.createServer(async (req, res) => {
  const say = (code, body, type = 'text/plain') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Content-Length': Buffer.byteLength(body) }); res.end(body); };
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p); if (!f.startsWith(ROOT + path.sep) || /(^|\/)\./.test(p)) return say(403, 'not allowed');
    say(200, await fs.promises.readFile(f), TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream');
  } catch (e) { say(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, 'not found'); }
}).listen(PORT, '127.0.0.1', () => console.log(`Game Studio is ready: http://localhost:${PORT}/`));
