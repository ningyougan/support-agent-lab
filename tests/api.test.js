import test from "node:test";
import assert from "node:assert/strict";
import { buildApp } from "../src/server.js";
import { Agent } from "../src/agent.js";
import { LocalLLM } from "../src/llm.js";
import { OrderTool, PolicyTool, RefundEligibilityTool, SubmitRefundTool, ToolRegistry } from "../src/tools.js";

test("agent endpoint returns a result", async () => {
  const tools = new ToolRegistry([
    new OrderTool("data/orders.json"),
    new RefundEligibilityTool("data/orders.json"),
    new PolicyTool("data/policies.json"),
    new SubmitRefundTool(),
  ]);
  const agent = new Agent({ llm: new LocalLLM(), tools, maxSteps: 6, tokenBudget: 2000 });
  const app = buildApp(agent);
  try {
    const response = await app.inject({
      method: "POST",
      url: "/agent/run",
      payload: { message: "Where is order O-2001?", approve_high_risk: false },
    });
    assert.equal(response.statusCode, 200);
    const body = response.json();
    assert.equal(body.final_answer.length > 0, true);
    assert.equal(body.tool_calls[0].tool, "lookup_order");
  } finally {
    await app.close();
  }
});
