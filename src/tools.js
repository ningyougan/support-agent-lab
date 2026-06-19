import { readFileSync } from "node:fs";

export class ToolRegistry {
  constructor(tools) {
    this.tools = new Map(tools.map((tool) => [tool.name, tool]));
  }

  list() {
    return [...this.tools.values()].map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: tool.parameters,
      high_risk: tool.highRisk,
    }));
  }

  get(name) {
    return this.tools.get(name);
  }
}

export class OrderTool {
  constructor(ordersPath) {
    this.ordersPath = ordersPath;
    this.orders = JSON.parse(readFileSync(ordersPath, "utf8"));
  }

  name = "lookup_order";
  description = "Look up a customer order by order id";
  parameters = [{ name: "order_id", type: "string", required: true }];
  highRisk = false;

  async execute({ order_id: orderId }) {
    const order = this.orders.find((item) => item.order_id === orderId);
    if (!order) {
      return { error: `order ${orderId} not found` };
    }
    return order;
  }
}

export class RefundEligibilityTool {
  constructor(ordersPath) {
    this.ordersPath = ordersPath;
    this.orders = JSON.parse(readFileSync(ordersPath, "utf8"));
  }

  name = "check_refund_eligibility";
  description = "Check whether an order is eligible for a refund";
  parameters = [{ name: "order_id", type: "string", required: true }];
  highRisk = false;

  async execute({ order_id: orderId }) {
    const order = this.orders.find((item) => item.order_id === orderId);
    if (!order) {
      return { error: `order ${orderId} not found` };
    }
    const daysSinceDelivery = Math.max(0, Math.floor((Date.now() - Date.parse(order.delivered_at)) / 86400000));
    return {
      order_id: order.order_id,
      eligible: daysSinceDelivery <= 30,
      days_since_delivery: daysSinceDelivery,
      reason: daysSinceDelivery <= 30 ? "within return window" : "outside 30 day return window",
    };
  }
}

export class PolicyTool {
  constructor(policiesPath, ragApiUrl = null) {
    this.policiesPath = policiesPath;
    this.ragApiUrl = ragApiUrl;
    this.policies = JSON.parse(readFileSync(policiesPath, "utf8"));
  }

  name = "lookup_policy";
  description = "Look up customer service policy by topic";
  parameters = [{ name: "topic", type: "string", required: true }];
  highRisk = false;

  async execute({ topic }) {
    const normalized = topic.toLowerCase().replace(/[^a-z\s]/g, "");
    const key = Object.keys(this.policies).find((name) => {
      const words = name.replace(/_/g, " ").split(" ");
      return words.some((word) => word.length > 3 && normalized.includes(word));
    }) ?? this.fallbackKey(normalized);
    if (key) {
      return { topic, content: this.policies[key] };
    }
    if (this.ragApiUrl) {
      try {
        const response = await fetch(`${this.ragApiUrl}/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: topic, user_roles: ["customer_support"] }),
        });
        if (response.ok) {
          const payload = await response.json();
          return { topic, content: payload.answer, citations: payload.citations ?? [] };
        }
      } catch {
        // fall through to local policy data
      }
    }
    return { topic, content: "No matching policy found in the local data set." };
  }

  fallbackKey(normalizedTopic) {
    if (normalizedTopic.includes("return")) return "return_window";
    if (normalizedTopic.includes("shipping")) return "shipping";
    if (normalizedTopic.includes("refund")) return "refund";
    if (normalizedTopic.includes("approval")) return "approval";
    return null;
  }
}

export class SubmitRefundTool {
  name = "submit_refund";
  description = "Submit a refund for an order";
  parameters = [
    { name: "order_id", type: "string", required: true },
    { name: "amount", type: "number", required: true },
  ];
  highRisk = true;

  async execute({ order_id: orderId, amount }) {
    return {
      order_id: orderId,
      amount,
      status: "submitted",
      message: `Refund of ${amount} dollars for ${orderId} has been submitted.`,
    };
  }
}
