import "dotenv/config";

export function getConfig() {
  return {
    llmProvider: process.env.LLM_PROVIDER ?? "local",
    openaiBaseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
    openaiApiKey: process.env.OPENAI_API_KEY ?? null,
    model: process.env.MODEL ?? "gpt-4o-mini",
    ragApiUrl: process.env.RAG_API_URL ?? null,
    maxSteps: Number(process.env.MAX_STEPS ?? 6),
    tokenBudget: Number(process.env.TOKEN_BUDGET ?? 2000),
    port: Number(process.env.PORT ?? 3001),
    ordersPath: process.env.ORDERS_PATH ?? "data/orders.json",
    policiesPath: process.env.POLICIES_PATH ?? "data/policies.json",
  };
}
