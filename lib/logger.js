const fs = require("fs");
const path = require("path");

const LOG_DIR = path.join(__dirname, "..", "logs");
const ERROR_FILE = path.join(LOG_DIR, "error.log");

let initialized = false;

function ensureDir() {
  if (initialized) return;
  fs.mkdirSync(LOG_DIR, { recursive: true });
  initialized = true;
}

function safeStringify(obj) {
  try {
    return JSON.stringify(obj);
  } catch {
    return String(obj);
  }
}

function appendLine(line) {
  try {
    ensureDir();
    fs.appendFileSync(ERROR_FILE, line + "\n", "utf8");
  } catch (e) {
    process.stderr.write(`[logger] failed to write log: ${e.message}\n`);
  }
}

function format(level, scope, message, meta) {
  const ts = new Date().toISOString();
  const base = `${ts} ${level} [${scope}] ${message}`;
  if (!meta || (typeof meta === "object" && !Object.keys(meta).length)) return base;
  return `${base} ${safeStringify(meta)}`;
}

function error(scope, message, meta) {
  const line = format("ERROR", scope, message, meta);
  console.error(line);
  appendLine(line);
}

function warn(scope, message, meta) {
  const line = format("WARN", scope, message, meta);
  console.warn(line);
  appendLine(line);
}

function info(scope, message, meta) {
  console.log(format("INFO", scope, message, meta));
}

module.exports = { error, warn, info };
