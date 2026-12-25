// A model client for the evaluation: it sends the runtime's requests to a real model over
// an OpenAI-compatible chat completions endpoint and returns the shape the runtime's
// runner expects. The key comes from the EVAL_API_KEY environment variable and is never
// written anywhere.

/**
 * Calls a real model for the runtime's runner, with pacing and retries for free tiers.
 */
export class LiveModel {
  /**
   * Create the client.
   *
   * :param options: baseUrl, model, apiKey, and optional minGapMs between requests.
   */
  constructor(options) {
    this.baseUrl = options.baseUrl.replace(/\/$/, "");
    this.model = options.model;
    this.apiKey = options.apiKey;
    this.minGapMs = options.minGapMs ?? 4000;
    this.lastCallAt = 0;
    this.calls = [];
  }

  /**
   * Wait a number of milliseconds.
   *
   * :param ms: How long.
   * :return: A promise that resolves after the wait.
   */
  static sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Send one chat request and return the reply the runner expects.
   *
   * :param request: The runner's request, with messages and tools.
   * :return: {content, toolCalls}.
   * :raises Error: When the provider refuses after every retry.
   */
  async chat(request) {
    const body = {model: this.model, messages: request.messages, temperature: 0.2};
    if (request.tools && request.tools.length) {
      body.tools = request.tools;
      body.tool_choice = "auto";
    }
    let lastError = "";
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const gap = this.minGapMs - (Date.now() - this.lastCallAt);
      if (gap > 0) {
        await LiveModel.sleep(gap);
      }
      this.lastCallAt = Date.now();
      let response = null;
      try {
        response = await fetch(`${this.baseUrl}/chat/completions`, {
          method: "POST",
          headers: {"Content-Type": "application/json", "Authorization": `Bearer ${this.apiKey}`},
          body: JSON.stringify(body),
        });
      } catch (error) {
        lastError = `network error: ${error.message}`;
        await LiveModel.sleep(5000 * (attempt + 1));
        continue;
      }
      if (response.status === 429 || response.status >= 500) {
        lastError = `HTTP ${response.status}`;
        await response.text();
        // Free tiers count per minute: wait out the window, a little longer each time.
        await LiveModel.sleep(Math.min(65000, 20000 + 15000 * attempt));
        continue;
      }
      const text = await response.text();
      if (!response.ok) {
        throw new Error(`The model provider answered ${response.status}: ${text.slice(0, 300)}`);
      }
      const message = JSON.parse(text).choices?.[0]?.message || {};
      const toolCalls = (message.tool_calls || []).map((call, index) => ({
        id: call.id || `call-${this.calls.length}-${index}`,
        type: "function",
        function: {name: call.function.name, arguments: call.function.arguments || "{}"},
      }));
      this.calls.push({tools: toolCalls.map((call) => call.function.name), hadText: Boolean(message.content)});
      return {content: message.content || "", toolCalls: toolCalls};
    }
    throw new Error(`The model provider kept refusing (${lastError}).`);
  }
}
