const crypto = require("crypto");

const ALGO = "aes-256-gcm";
const IV_LEN = 12;
const TAG_LEN = 16;
const KEY_LEN = 32;

let key;

function init(masterKeyB64) {
  if (!masterKeyB64) throw new Error("APP_ENCRYPTION_KEY is required");
  const buf = Buffer.from(masterKeyB64, "base64");
  if (buf.length !== KEY_LEN) {
    throw new Error(`APP_ENCRYPTION_KEY must decode to ${KEY_LEN} bytes (got ${buf.length})`);
  }
  key = buf;
}

function encrypt(plaintext) {
  if (!key) throw new Error("crypto not initialized");
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const enc = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]);
}

function decrypt(buf) {
  if (!key) throw new Error("crypto not initialized");
  if (!Buffer.isBuffer(buf) || buf.length < IV_LEN + TAG_LEN) {
    throw new Error("ciphertext is malformed");
  }
  const iv = buf.subarray(0, IV_LEN);
  const tag = buf.subarray(IV_LEN, IV_LEN + TAG_LEN);
  const data = buf.subarray(IV_LEN + TAG_LEN);
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(data), decipher.final()]);
  return dec.toString("utf8");
}

function encryptNumber(n) {
  return encrypt(String(n));
}

function decryptNumber(buf) {
  return Number(decrypt(buf));
}

module.exports = { init, encrypt, decrypt, encryptNumber, decryptNumber };
