// Azure App Service (Linux). Endast filer under dist/ ingår i webbappen.
// All speldata och bildavläsning hanteras i användarens webbläsare.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream");

const root = path.join(__dirname, "dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".traineddata": "application/octet-stream",
  ".wasm": "application/wasm",
};

// Skapa en lista över tillåtna URL:er vid start. Ingen användarinmatning används som filsökväg.
const assets = new Map();
for (const name of fs.readdirSync(root, { recursive: true })) {
  const file = path.join(root, name);
  const type = types[path.extname(name)];
  if (type && fs.lstatSync(file).isFile()) {
    assets.set("/" + name.split(path.sep).join("/"), { file, type });
  }
}
assets.set("/", assets.get("/index.html"));

const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-cache");
  if (!["GET", "HEAD"].includes(req.method)) {
    return res.writeHead(405, { Allow: "GET, HEAD" }).end();
  }
  if (url === "/health") {
    return res.writeHead(200, { "Content-Type": "text/plain" }).end("OK");
  }
  const asset = assets.get(url);
  if (!asset) return res.writeHead(404).end();
  fs.stat(asset.file, (err, stat) => {
    if (err) return res.writeHead(404).end();
    const tag = 'W/"' + stat.size + "-" + stat.mtimeMs + '"';
    res.setHeader("ETag", tag);
    if (req.headers["if-none-match"] === tag) return res.writeHead(304).end();
    res.writeHead(200, {
      "Content-Type": asset.type,
      "Content-Length": stat.size,
    });
    if (req.method === "HEAD") return res.end();
    pipeline(fs.createReadStream(asset.file), res, (error) => {
      if (error && !res.destroyed) res.destroy(error);
    });
  });
});

if (require.main === module) {
  const port = Number(process.env.PORT || 8080);
  server.listen(port, "0.0.0.0", () =>
    console.log("Stacking startad på port " + port),
  );
}
module.exports = server;
