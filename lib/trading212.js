const axios = require("axios");

class Trading212Client {
  constructor({ baseUrl = "https://live.trading212.com", timeoutMs = 15000 } = {}) {
    this.baseUrl = baseUrl;
    this.timeoutMs = timeoutMs;
  }

  http(token) {
    return axios.create({
      baseURL: this.baseUrl,
      timeout: this.timeoutMs,
      headers: { Authorization: `Basic ${token}` },
    });
  }

  async fetchPositions(token) {
    const res = await this.http(token).get("/api/v0/equity/positions");
    if (!Array.isArray(res.data)) {
      throw new Error("Trading212: positions response is not an array");
    }
    return res.data;
  }

  async fetchExchanges(token) {
    const res = await this.http(token).get("/api/v0/equity/metadata/exchanges");
    if (!Array.isArray(res.data)) {
      throw new Error("Trading212: exchanges response is not an array");
    }
    return res.data;
  }

  async fetchInstruments(token) {
    const res = await this.http(token).get("/api/v0/equity/metadata/instruments");
    if (!Array.isArray(res.data)) {
      throw new Error("Trading212: instruments response is not an array");
    }
    return res.data;
  }

  async fetchAccountCash(token) {
    const res = await this.http(token).get("/api/v0/equity/account/cash");
    return res.data;
  }

  async verifyToken(token) {
    try {
      await this.fetchPositions(token);
      return { ok: true };
    } catch (e) {
      const status = e?.response?.status;
      return { ok: false, status, message: e?.response?.data?.message || e.message };
    }
  }

  normalizePositions(raw) {
    const out = [];
    for (const p of raw || []) {
      const ticker = p?.instrument?.ticker;
      if (!ticker) continue;
      const quantity = Number(p?.quantity);
      const currentPrice = Number(p?.currentPrice);
      const value = Number.isFinite(quantity) && Number.isFinite(currentPrice)
        ? quantity * currentPrice
        : NaN;
      if (!Number.isFinite(value)) continue;
      out.push({
        ticker,
        name: p?.instrument?.name || ticker,
        currency: (p?.instrument?.currency || "EUR").toUpperCase(),
        value,
        quantity,
      });
    }
    return out;
  }
}

module.exports = { Trading212Client };
