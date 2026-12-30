// Skapa en ren distributionsmapp från den testade klienten. Ingen .git eller lokal konfiguration.
const fs = require("node:fs");
fs.rmSync("release", { recursive: true, force: true });
fs.cpSync("dist", "release/dist", { recursive: true });
fs.copyFileSync("server.js", "release/server.js");
const { name, version, engines } = require("./package.json");
fs.writeFileSync(
  "release/package.json",
  JSON.stringify(
    {
      name,
      version,
      private: true,
      engines,
      scripts: { start: "node server.js" },
    },
    null,
    2,
  ),
);
