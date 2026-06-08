# support-agent-lab

A customer support agent that uses tools, enforces guardrails, supports human approval for high-risk actions, and ships with an evaluation harness.

The agent runs with a deterministic local LLM by default, so it can be demoed and tested without an API key. Set `LLM_PROVIDER=openai` to use an OpenAI-compatible chat API. The policy tool can optionally call the `enterprise-rag-copilot` service through `RAG_API_URL`.

## Features

- ReAct-style loop with tool registry
- Order lookup, refund eligibility, policy lookup, and refund submission tools
- Guardrails for prompt injection and PII
- Human approval for high-risk actions
- Token budget and max step limits
- Structured JSON logs
- Golden-set evaluation and Fastify API

## Quick start

```bash
npm install
npm start
```

Run tests:

```bash
npm test
```

Run evaluation:

```bash
npm run eval
```

Run the interactive demo:

```bash
npm run demo
```

## API

### `POST /agent/run`

```json
{
  "message": "Refund order O-2001 for 600 dollars",
  "approve_high_risk": true
}
```

Response includes the final answer, transcript, tool calls, and whether any high-risk action was blocked.

### `GET /health`

Returns service status.

## Configuration

- `LLM_PROVIDER=local` or `openai`
- `OPENAI_API_KEY=...` when using a real model
- `RAG_API_URL=http://localhost:3000` to connect policy lookups to the RAG service
- `MAX_STEPS=6`, `TOKEN_BUDGET=2000`

## Project layout

```text
src/
  agent.js        agent loop and orchestration
  cli.js          interactive demo
  config.js       runtime configuration
  guardrails.js   input and output checks
  llm.js          local and OpenAI-compatible decision clients
  server.js       Fastify API
  tools.js        tool registry and tools
data/
eval/golden_set.json
scripts/run-eval.js
tests/
```
