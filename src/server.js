import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import { Agent } from "./agent.js";
import { getConfig } from "./config.js";
import { LocalLLM, OpenAICompatibleClient } from "./llm.js";
import { OrderTool, PolicyTool, RefundEligibilityTool, SubmitRefundTool, ToolRegistry } from "./tools.js";

export function createAgent(config) {
  const tools = new ToolRegistry([
    new OrderTool(config.ordersPath),
    new RefundEligibilityTool(config.ordersPath),
    new PolicyTool(config.policiesPath, config.ragApiUrl),
    new SubmitRefundTool(),
  ]);
  const llm = config.llmProvider === "openai" ? new OpenAICompatibleClient(config) : new LocalLLM();
  return new Agent({
    llm,
    tools,
    maxSteps: config.maxSteps,
    tokenBudget: config.tokenBudget,
  });
}

export function buildApp(agent) {
  const app = Fastify({ logger: false });
  app.get("/health", async () => ({ status: "ok" }));
  app.post(
    "/agent/run",
    {
      schema: {
        body: {
          type: "object",
          required: ["message"],
          properties: {
            message: { type: "string" },
            approve_high_risk: { type: "boolean", default: false },
          },
        },
      },
    },
    async (request) => {
      const { message, approve_high_risk: approveHighRisk = false } = request.body;
      return agent.run(message, { approveHighRisk });
    }
  );
  return app;
}

async function start() {
  const config = getConfig();
  const agent = createAgent(config);
  const app = buildApp(agent);
  await app.listen({ port: config.port, host: "0.0.0.0" });
  console.log(`support agent listening on :${config.port}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  start().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
