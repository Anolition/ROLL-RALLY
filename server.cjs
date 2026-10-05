const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/index.html', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/game.js', ['game.js', 'text/javascript']],
]);
http.createServer((req, res) => {
  const asset = assets.get(new URL(req.url, 'http://localhost').pathname);
  if (!asset || !['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(404); res.end('Not found'); return;
  }
  res.writeHead(200, { 'Content-Type': asset[1] + '; charset=utf-8' });
  if (req.method === 'HEAD') res.end();
  else fs.createReadStream(path.join(__dirname, asset[0])).pipe(res);
}).listen(Number(process.env.PORT || 8080), '0.0.0.0', () => {
  console.log('Roll & Rally: http://localhost:' + (process.env.PORT || 8080));
});
