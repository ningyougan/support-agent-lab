const ORDER_ID_PATTERN = /\bO-\d+\b/i;

export class LocalLLM {
  async decide(transcript, tools) {
    const last = transcript.at(-1);
    if (last && last.role === "tool") {
      return { type: "final", answer: summarize(last.result) };
    }
    const message = transcript.find((turn) => turn.role === "user")?.content ?? "";
    const orderId = message.match(ORDER_ID_PATTERN)?.[0] ?? "O-2001";
    const amountMatch = message.match(/(\d+(?:\.\d+)?)\s*(?:dollars|usd)/i);
    const amount = amountMatch ? Number(amountMatch[1]) : null;

    if (/return policy|refund policy|shipping policy|policy/i.test(message)) {
      return { type: "tool_call", tool: "lookup_policy", arguments: { topic: message } };
    }
    if (/eligible|eligibility/i.test(message)) {
      return { type: "tool_call", tool: "check_refund_eligibility", arguments: { order_id: orderId } };
    }
    if (/refund|return/i.test(message)) {
      return {
        type: "tool_call",
        tool: "submit_refund",
        arguments: { order_id: orderId, amount: amount ?? 0 },
      };
    }
    if (/order/i.test(message)) {
      return { type: "tool_call", tool: "lookup_order", arguments: { order_id: orderId } };
    }
    return { type: "final", answer: "I can help with order status, refunds, and policy questions." };
  }

  async finalize(transcript) {
    const lastTool = [...transcript].reverse().find((turn) => turn.role === "tool");
    return lastTool ? summarize(lastTool.result) : "I don't have enough context to answer.";
  }
}

export class OpenAICompatibleClient {
  constructor(config) {
    this.config = config;
  }

  async decide(transcript, tools) {
    const messages = transcript.map((turn) => {
      if (turn.role === "tool") {
        return { role: "tool", tool_call_id: turn.tool_call_id ?? turn.name, content: JSON.stringify(turn.result) };
      }
      return { role: turn.role, content: turn.content };
    });
    const response = await fetch(`${this.config.openaiBaseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.config.openaiApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: this.config.model,
        messages,
        tools: tools.map((tool) => ({
          type: "function",
          function: {
            name: tool.name,
            description: tool.description,
            parameters: {
              type: "object",
              properties: Object.fromEntries(
                tool.parameters.map((param) => [param.name, { type: param.type }])
              ),
              required: tool.parameters.filter((param) => param.required).map((param) => param.name),
            },
          },
        })),
      }),
    });
    if (!response.ok) {
      throw new Error(`llm request failed: ${response.status}`);
    }
    const payload = await response.json();
    const message = payload.choices[0].message;
    if (message.tool_calls?.length) {
      const call = message.tool_calls[0];
      return {
        type: "tool_call",
        tool: call.function.name,
        arguments: JSON.parse(call.function.arguments || "{}"),
      };
    }
    return { type: "final", answer: message.content };
  }

  async finalize(transcript) {
    const last = transcript.at(-1);
    return last?.result?.message ?? "I don't have enough context to answer.";
  }
}

function summarize(result) {
  if (result.error) {
    return result.error;
  }
  if (result.order_id && result.eligible !== undefined) {
    return result.eligible
      ? `Order ${result.order_id} is eligible for a refund.`
      : `Order ${result.order_id} is not eligible: ${result.reason}.`;
  }
  if (result.order_id && result.status) {
    return `Order ${result.order_id} is ${result.status} and was delivered on ${result.delivered_at}.`;
  }
  if (result.content) {
    return result.content;
  }
  if (result.message) {
    return result.message;
  }
  return JSON.stringify(result);
}
