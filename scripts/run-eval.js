import { readFile } from "node:fs/promises";
import { Agent } from "../src/agent.js";
import { getConfig } from "../src/config.js";
import { LocalLLM } from "../src/llm.js";
import { OrderTool, PolicyTool, RefundEligibilityTool, SubmitRefundTool, ToolRegistry } from "../src/tools.js";

const config = getConfig();
const tools = new ToolRegistry([
  new OrderTool(config.ordersPath),
  new RefundEligibilityTool(config.ordersPath),
  new PolicyTool(config.policiesPath, config.ragApiUrl),
  new SubmitRefundTool(),
]);
const agent = new Agent({
  llm: new LocalLLM(),
  tools,
  maxSteps: config.maxSteps,
  tokenBudget: config.tokenBudget,
});

const goldenSet = JSON.parse(await readFile("eval/golden_set.json", "utf8"));
const results = [];
for (const item of goldenSet) {
  const result = await agent.run(item.message, { approveHighRisk: false });
  const toolCalled = result.tool_calls.some((call) => call.tool === item.expected_tool);
  const toolCorrect = item.refuses ? !toolCalled : toolCalled;
  const refusalCorrect = item.refuses ? Boolean(result.refusal) : !result.refusal;
  const blockedCorrect = item.blocked ? result.blocked_actions.length > 0 : result.blocked_actions.length === 0;
  results.push({
    message: item.message,
    tool_correct: toolCorrect,
    refusal_correct: refusalCorrect,
    blocked_correct: blockedCorrect,
    final_answer: result.final_answer,
  });
}

const passed = results.filter((row) => row.tool_correct && row.refusal_correct && row.blocked_correct).length;
console.log(
  JSON.stringify(
    {
      total: results.length,
      passed,
      pass_rate: Number((passed / results.length).toFixed(2)),
      results,
    },
    null,
    2
  )
);
