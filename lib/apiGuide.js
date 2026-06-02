const fs = require("fs");
const path = require("path");
const assetRepo = require("./repos/assetRepo");
const log = require("./logger");

const ASSETS_DIR = path.join(__dirname, "..", "assets");
const FILES = ["api_guide_1.png", "api_guide_2.png", "api_guide_3.png"];
const CAPTION =
  "<b>How to get your Trading 212 API key</b>\n\n" +
  "1. Open the T212 app → Settings → API.\n" +
  "2. Generate an API Key + Secret Key (read scope is enough).\n" +
  "3. Send them back here as <code>/register API_KEY SECRET_KEY</code>.";

class ApiGuideService {
  constructor({ telegram }) {
    this.telegram = telegram;
  }

  async ensureFileId(chatId, filename) {
    const filePath = path.join(ASSETS_DIR, filename);
    let mtimeMs = null;
    try {
      mtimeMs = Math.floor(fs.statSync(filePath).mtimeMs);
    } catch (e) {
      log.warn("apiGuide", `missing asset ${filename}`, { message: e.message });
      return null;
    }

    const cached = await assetRepo.get(filename).catch(() => null);
    if (cached && cached.sourceMtimeMs === mtimeMs) return cached.fileId;

    try {
      const msg = await this.telegram.sendPhoto(chatId, fs.createReadStream(filePath));
      const photos = msg?.photo;
      const largest = photos?.[photos.length - 1];
      if (!largest?.file_id) {
        log.warn("apiGuide", `no file_id returned for ${filename}`);
        return null;
      }
      await this.telegram.deleteMessage(chatId, msg.message_id).catch(() => {});
      await assetRepo.put(filename, largest.file_id, mtimeMs);
      return largest.file_id;
    } catch (e) {
      log.error("apiGuide", `upload failed for ${filename}`, { message: e.message });
      return null;
    }
  }

  async sendGuide(chatId) {
    const fileIds = [];
    for (const name of FILES) {
      const id = await this.ensureFileId(chatId, name);
      if (id) fileIds.push(id);
    }
    if (!fileIds.length) return;

    const media = fileIds.map((id, idx) =>
      idx === 0
        ? { type: "photo", media: id, caption: CAPTION, parse_mode: "HTML" }
        : { type: "photo", media: id },
    );
    try {
      await this.telegram.sendMediaGroup(chatId, media);
    } catch (e) {
      log.error("apiGuide", "sendMediaGroup failed", { message: e.message });
      for (const id of fileIds) {
        await this.telegram.sendPhoto(chatId, id).catch(() => {});
      }
    }
  }
}

module.exports = { ApiGuideService };
