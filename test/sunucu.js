// Yerel test sunucusu: GitHub Pages gibi gzip + gerçek 404. Kullanım: node test/sunucu.js <klasör> <port>
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const kok = path.resolve(process.argv[2] || "docs"), port = +(process.argv[3] || 18765);
const T = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".mp4": "video/mp4", ".woff2": "font/woff2" };
http.createServer((q, r) => {
  let f = path.join(kok, decodeURIComponent(new URL(q.url, "http://x").pathname)), d = 200;
  if (!f.startsWith(kok)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
  if (!fs.existsSync(f)) { d = 404; f = path.join(kok, "404.html"); if (!fs.existsSync(f)) { r.writeHead(404); return r.end("404"); } }
  const e = path.extname(f), b = fs.readFileSync(f), h = { "Content-Type": T[e] || "application/octet-stream", "Cache-Control": "max-age=600" };
  if ([".html", ".css", ".js", ".svg", ".xml", ".txt"].includes(e)) { h["Content-Encoding"] = "gzip"; r.writeHead(d, h); return r.end(zlib.gzipSync(b)); }
  r.writeHead(d, h); r.end(b);
}).listen(port, "127.0.0.1", () => console.log("hazır", port, kok));
