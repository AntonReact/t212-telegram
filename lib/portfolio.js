const { DateTime } = require("luxon");
const userRepo = require("./repos/userRepo");
const positionRepo = require("./repos/positionRepo");
const messageBuilder = require("./messageBuilder");
const periods = require("./periods");
const tzHelpers = require("./timezone");

class PortfolioService {
  constructor({ trading212, fx }) {
    this.trading212 = trading212;
    this.fx = fx;
  }

  async convertRows(rows, baseCurrency, dateIso) {
    const out = [];
    for (const r of rows) {
      let valueBase = r.value;
      if (r.currency.toUpperCase() !== baseCurrency.toUpperCase()) {
        try {
          valueBase = await this.fx.convert({
            amount: r.value,
            from: r.currency,
            to: baseCurrency,
            date: dateIso,
          });
        } catch (e) {
          console.error(`[fx] convert ${r.currency}->${baseCurrency} failed:`, e.message);
          valueBase = r.value;
        }
      }
      out.push({ ...r, valueBase });
    }
    return out;
  }

  async fetchLiveRows(user) {
    const token = userRepo.decryptToken(user);
    const raw = await this.trading212.fetchPositions(token);
    const normalized = this.trading212.normalizePositions(raw);
    const today = DateTime.utc().toISODate();
    return this.convertRows(normalized, user.baseCurrency, today);
  }

  async fetchAndPersist(user) {
    const rows = await this.fetchLiveRows(user);
    const at = DateTime.utc().toJSDate();
    await positionRepo.insertSnapshot(
      user.id,
      at,
      rows.map((r) => ({
        ticker: r.ticker,
        name: r.name,
        currency: user.baseCurrency,
        value: r.valueBase,
      })),
    );
    await userRepo.markFetched(user.id, at);
    return { fetchedAt: at, rows };
  }

  async hydrateBaseline(stored) {
    if (!stored) return null;
    return stored.rows.map((p) => ({
      ticker: p.ticker,
      name: p.name,
      currency: p.currency,
      valueBase: p.value,
    }));
  }

  async buildScheduledReport(user) {
    const mode = user.notifyMode;
    if (mode === "stopped") return null;

    const periodStart = periods.periodStart(mode);
    const latest = await positionRepo.latestSnapshot(user.id);
    if (!latest) return "No portfolio data yet — wait for the next fetch.";

    const baselineStored = await positionRepo.snapshotOnOrBefore(
      user.id,
      periodStart.toJSDate(),
    );
    const baselineRows = await this.hydrateBaseline(baselineStored);
    const currentRows = (await this.hydrateBaseline({ rows: latest.rows })) || [];

    return messageBuilder.compose({
      title: periods.titleFor(mode),
      baseCurrency: user.baseCurrency,
      currentRows,
      baselineRows,
    });
  }

  async buildNowReport(user) {
    const currentRows = await this.fetchLiveRows(user);
    const liveBased = currentRows.map((r) => ({
      ticker: r.ticker,
      name: r.name,
      currency: user.baseCurrency,
      valueBase: r.valueBase,
    }));

    const startOfDayUtc = tzHelpers
      .userNow(user.timezone)
      .startOf("day")
      .toUTC()
      .toJSDate();
    const firstToday = await positionRepo.firstSnapshotOnOrAfter(
      user.id,
      startOfDayUtc,
    );
    const baselineRows = await this.hydrateBaseline(firstToday);

    return messageBuilder.compose({
      title: "Now",
      baseCurrency: user.baseCurrency,
      currentRows: liveBased,
      baselineRows,
    });
  }

  async buildHistoryReport(user, target) {
    const fromJs = target.from.toJSDate();
    const toJs = target.to.toJSDate();
    const inRange = await positionRepo.snapshotForDay(user.id, fromJs, toJs);
    if (!inRange) return `No data for ${target.label}.`;

    const baselineStored = await positionRepo.snapshotOnOrBefore(user.id, fromJs);
    const baselineRows = await this.hydrateBaseline(baselineStored);
    const currentRows = await this.hydrateBaseline({ rows: inRange.rows });

    return messageBuilder.compose({
      title: target.label,
      baseCurrency: user.baseCurrency,
      currentRows,
      baselineRows,
    });
  }
}

module.exports = { PortfolioService };
