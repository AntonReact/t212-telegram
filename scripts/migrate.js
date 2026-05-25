const path = require("path");
const config = require("../config");
const db = require("../lib/db");

(async () => {
  db.init(config.postgres);
  try {
    await db.migrate(path.join(__dirname, "..", "migrations"));
    console.log("[migrate] done");
  } catch (e) {
    console.error("[migrate] failed:", e.message);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
})();
