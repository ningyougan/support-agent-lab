# Design

The agent loop is deliberately small:

1. The LLM client decides whether to answer or call a tool.
2. The tool registry resolves the tool and checks whether it is high risk.
3. High-risk tools require approval; otherwise the action is blocked.
4. Tool results are appended to the transcript and fed back to the LLM.
5. The loop stops on a final answer, max steps, or token budget.

The same transcript format works with the local deterministic client and an OpenAI-compatible API.
