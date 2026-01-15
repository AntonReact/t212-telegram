const axios = require("axios");

function createTrading212Client(config) {
  const http = axios.create({
    baseURL: config.baseUrl,
    timeout: config.timeoutMs
  });

  async function fetchPositions() {
    const res = await http.get(config.positionsPath, {
      auth: { username: config.apiKey, password: config.apiSecret }
    });
    if (!Array.isArray(res.data)) {
      throw new Error("Trading212: positions response is not an array");
    }
    return res.data;
  }

  return { fetchPositions };
}

module.exports = { createTrading212Client };