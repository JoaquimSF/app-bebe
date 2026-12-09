// Servidor local só para testar no computador/celular da mesma rede: node server.js
const http = require('http'), fs = require('fs'), path = require('path');
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const f = path.join(__dirname, path.normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^[\\/]+/, '') || 'index.html');
  if (!f.startsWith(__dirname)) return res.writeHead(403).end();
  fs.readFile(f, (err, d) => err ? res.writeHead(404).end() : res.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'text/plain', 'Cache-Control': 'no-cache' }).end(d));
}).listen(process.env.PORT || 5173, () => console.log('http://localhost:' + (process.env.PORT || 5173)));
