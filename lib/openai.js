const OpenAI = require("openai");
const { DateTime } = require("luxon");
const config = require("../config");

const client = new OpenAI({
  apiKey: config.openai.apiKey,
});

const SESSION_HOURS_LIMIT = 2;
let currentSessionDate = DateTime.now();
const initialHistory = [{ role: "system", content: "You are a stock market advisor." }];
let sessionDailyChatHistory = [...initialHistory];

const getInitialCommand = (tickers) => {
  return `Here are the current stock positions I have: ${tickers.join(", ")}.
Based on recent market trends and news, provide a detailed analysis for each ticker.
If I need to optimize my portfolio, suggest which stocks to hold, sell, or buy more of.
Provide reasons for each recommendation. The answer must suit for Telegram chat message format (html).`;
};

/** @description get advice from GPT */
const getAdvice = async (tickers, command) => {
  try {
    const isSessionExpired = currentSessionDate.diffNow('hour') > SESSION_HOURS_LIMIT;
    if (isSessionExpired) {
      currentSessionDate = DateTime.now();
      sessionDailyChatHistory = [...initialHistory];
    }

    const question = getInitialCommand(tickers);

    if (sessionDailyChatHistory.length === 1) {
      sessionDailyChatHistory.push({ role: "user", content: question });
    }

    if (command) {
      sessionDailyChatHistory.push({ role: "user", content: command });
    }

    const response = await client.responses.create({
      model: "gpt-5.2-chat-latest",
      messages: sessionDailyChatHistory,
    });

    if (response.output_text) {
      sessionDailyChatHistory.push({ role: "advisor", content: command });
    }


    return response.output_text;
  } catch (error) {
    console.error("Error getting advice from OpenAI:", error);
    return null;
  }
};

module.exports = {
  getAdvice,
};
