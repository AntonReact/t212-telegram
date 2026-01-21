const OpenAI = require("openai");
const config = require("../config");

const client = new OpenAI({
  apiKey: config.openai.apiKey,
});

/** @description get advice from GPT */
const getAdvice = async (tickers) => {
  try {
    const question = `Here are the current stock positions I have: ${tickers.join(", ")}.
Based on recent market trends and news, provide a detailed analysis for each ticker.
If I need to optimize my portfolio, suggest which stocks to hold, sell, or buy more of.
Provide reasons for each recommendation. The answer should be suitable for telegram message format.`;

    const response = await client.responses.create({
      model: "gpt-5.2-chat-latest",
      instructions: "You are a stock market advisor and researcher.",
      input: question,
    });

    return response.output_text;
  } catch (error) {
    console.error("Error getting advice from OpenAI:", error);
    return null;
  }
};

module.exports = {
  getAdvice,
};
