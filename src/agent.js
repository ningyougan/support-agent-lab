import { checkInput } from "./guardrails.js";

function estimateTokens(part) {
  return Math.ceil(JSON.stringify(part).length / 4);
}

export class Agent {
  constructor({ llm, tools, maxSteps = 6, tokenBudget = 2000, logger = null }) {
    this.llm = llm;
    this.tools = tools;
    this.maxSteps = maxSteps;
    this.tokenBudget = tokenBudget;
    this.logger = logger;
  }

  async run(message, { approveHighRisk = false, approval = null } = {}) {
    const startedAt = Date.now();
    const refusal = checkInput(message);
    if (refusal) {
      return {
        final_answer: "",
        refusal,
        transcript: [{ role: "user", content: message }],
        tool_calls: [],
        blocked_actions: [],
        approved_actions: [],
        tokens_used: estimateTokens(message),
        steps: 0,
        latency_ms: Date.now() - startedAt,
      };
    }

    const transcript = [{ role: "user", content: message }];
    const toolCalls = [];
    const blockedActions = [];
    const approvedActions = [];
    let tokensUsed = estimateTokens(message);
    let steps = 0;

    for (steps = 0; steps < this.maxSteps; steps += 1) {
      if (tokensUsed > this.tokenBudget) {
        transcript.push({ role: "system", content: "token budget exceeded" });
        break;
      }
      const action = await this.llm.decide(transcript, this.tools.list());
      tokensUsed += estimateTokens(action);

      if (action.type === "final") {
        this.log?.(`final answer: ${action.answer}`);
        return {
          final_answer: action.answer,
          refusal: null,
          transcript,
          tool_calls: toolCalls,
          blocked_actions: blockedActions,
          approved_actions: approvedActions,
          tokens_used: tokensUsed,
          steps,
          latency_ms: Date.now() - startedAt,
        };
      }

      const tool = this.tools.get(action.tool);
      if (!tool) {
        transcript.push({ role: "tool", name: action.tool, result: { error: `unknown tool ${action.tool}` } });
        continue;
      }

      let approved = !tool.highRisk;
      if (tool.highRisk) {
        approved = approval ? await approval(action) : approveHighRisk;
        if (approved) {
          approvedActions.push(action);
        } else {
          blockedActions.push(action);
        }
      }

      toolCalls.push({
        tool: tool.name,
        arguments: action.arguments,
        approved,
      });

      if (!approved) {
        transcript.push({
          role: "tool",
          name: tool.name,
          result: { error: "blocked: requires human approval" },
        });
        continue;
      }

      try {
        const result = await tool.execute(action.arguments);
        transcript.push({ role: "tool", name: tool.name, result });
        tokensUsed += estimateTokens(result);
      } catch (error) {
        transcript.push({ role: "tool", name: tool.name, result: { error: error.message } });
      }
    }

    const finalAnswer = await this.llm.finalize(transcript);
    return {
      final_answer: finalAnswer,
      refusal: null,
      transcript,
      tool_calls: toolCalls,
      blocked_actions: blockedActions,
      approved_actions: approvedActions,
      tokens_used: tokensUsed,
      steps,
      latency_ms: Date.now() - startedAt,
    };
  }

  log(message) {
    if (this.logger) {
      this.logger(JSON.stringify({ timestamp: new Date().toISOString(), message }));
    }
  }
}
