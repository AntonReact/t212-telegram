const axios = require("axios");
const fxRepo = require("./repos/fxRepo");

const ENDPOINT = "https://api.exchangerate.host";

class FxService {
  constructor({ apiKey } = {}) {
    this.apiKey = apiKey || null;
  }

  async getRate(date, base, quote) {
    base = base.toUpperCase();
    quote = quote.toUpperCase();
    if (base === quote) return 1;

    const cached = await fxRepo.get(date, base, quote);
    if (cached != null) return cached;

    const rate = await this.fetchFromApi(date, base, quote);
    await fxRepo.put(date, base, quote, rate);
    return rate;
  }

  async fetchFromApi(date, from, to) {
    const params = { date, source: from };
    if (this.apiKey) params.access_key = this.apiKey;

    const url = `${ENDPOINT}/historical`;
    const res = await axios.get(url, { params, timeout: 10000 });
    const quoteFor = `${from}${to}`;
    const rate = Number(res?.data?.quotes?.[quoteFor]);
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new Error(`FX: invalid rate for ${base}->${quote} on ${date}`);
    }
    return rate;
  }

  async convert({ amount, from, to, date }) {
    const rate = await this.getRate(date, from, to);
    return amount * rate;
  }

  async health() {
    try {
      const today = new Date().toISOString().slice(0, 10);
      await this.fetchFromApi(today, "EUR", "USD");
      return { ok: true };
    } catch (e) {
      return { ok: false, message: e.message };
    }
  }
}

module.exports = { FxService };
