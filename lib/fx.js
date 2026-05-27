const axios = require("axios");
const fxRepo = require("./repos/fxRepo");
const log = require("./logger");

class FxService {
  constructor({ apiKey } = {}) {
    this.apiKey = apiKey || null;
    this.providers = [
      { name: "exchangerate.host", fn: this.fetchExchangerateHost.bind(this) },
      { name: "frankfurter.app", fn: this.fetchFrankfurter.bind(this) },
    ];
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
    let lastErr;
    for (const provider of this.providers) {
      try {
        const rate = await provider.fn(date, from, to);
        if (Number.isFinite(rate) && rate > 0) return rate;
        throw new Error("invalid rate value");
      } catch (e) {
        lastErr = e;
        log.warn("fx", `${provider.name} failed`, {
          date,
          from,
          to,
          message: e.message,
        });
      }
    }
    log.error("fx", "all providers failed", {
      date,
      from,
      to,
      message: lastErr?.message,
    });
    throw lastErr || new Error("FX: all providers failed");
  }

  async fetchExchangerateHost(date, from, to) {
    const params = { date, source: from };
    if (this.apiKey) params.access_key = this.apiKey;
    const url = "https://api.exchangerate.host/historical";
    const res = await axios.get(url, { params, timeout: 10000 });
    const key = `${from}${to}`;
    return Number(res?.data?.quotes?.[key]);
  }

  async fetchFrankfurter(date, from, to) {
    const url = `https://api.frankfurter.app/${date}`;
    const res = await axios.get(url, {
      params: { from, to },
      timeout: 10000,
    });
    return Number(res?.data?.rates?.[to]);
  }

  async convert({ amount, from, to, date }) {
    const rate = await this.getRate(date, from, to);
    return amount * rate;
  }

  async health() {
    const today = new Date().toISOString().slice(0, 10);
    const results = [];
    for (const provider of this.providers) {
      try {
        const rate = await provider.fn(today, "EUR", "USD");
        results.push({
          name: provider.name,
          ok: Number.isFinite(rate) && rate > 0,
        });
      } catch (e) {
        results.push({ name: provider.name, ok: false, message: e.message });
      }
    }
    return {
      ok: results.some((r) => r.ok),
      providers: results,
    };
  }
}

module.exports = { FxService };
