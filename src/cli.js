import { createInterface } from "node:readline/promises";
import { createAgent } from "./server.js";
import { getConfig } from "./config.js";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const config = getConfig();
const agent = createAgent(config);

console.log("Support agent demo. Type a question, or 'exit' to quit.");

while (true) {
  const message = await rl.question("you> ");
  if (message.trim().toLowerCase() === "exit") {
    break;
  }
  const result = await agent.run(message, {
    approveHighRisk: false,
    approval: async (action) => {
      const answer = await rl.question(`Approve ${action.tool}? (y/N) `);
      return answer.trim().toLowerCase() === "y";
    },
  });
  console.log(`agent> ${result.refusal ?? result.final_answer}`);
}

rl.close();
