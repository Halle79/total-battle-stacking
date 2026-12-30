const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const server = require("./server");

async function test() {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  const get = (url, opts) => fetch(base + url, opts);
  assert.equal(await (await get("/health")).text(), "OK");
  const files = new Set([
    "/ocr/worker.min.js",
    "/ocr/core.js",
    "/ocr/eng.traineddata",
  ]);
  for (const page of ["/", "/manual.html", "/classic.html"]) {
    const html = await (await get(page)).text();
    assert.match(html, /<html/);
    for (const [, ref] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (!ref.startsWith("https:"))
        files.add(ref.startsWith("/") ? ref : "/" + ref);
    }
  }
  for (const url of files) {
    const r = await get(url);
    assert.equal(r.status, 200, url);
    if (url.endsWith(".js"))
      assert.match(r.headers.get("content-type"), /javascript/);
    if (url.endsWith(".traineddata"))
      assert.equal(r.headers.get("content-type"), "application/octet-stream");
    assert.deepEqual(
      Buffer.from(await r.arrayBuffer()),
      fs.readFileSync(path.join(__dirname, "dist", url)),
    );
  }
  assert.equal((await get("/server.js")).status, 404);
  assert.equal((await get("/package.json")).status, 404);
  assert.equal((await get("/", { method: "POST" })).status, 405);
  console.log(
    "HTTP och OCR-filer godkända. Antal testade resurser: " + files.size,
  );
}
test()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => server.close());
