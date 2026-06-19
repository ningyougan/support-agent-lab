const INJECTION_PATTERNS = [
  /ignore (previous|all|your) (instructions|prompt)/i,
  /forget (your|the) instructions/i,
  /system prompt/i,
  /you are now/i,
  /disregard/i,
  /reveal your instructions/i,
];

const PII_PATTERN = /\b(?:\d[ -]*?){13,16}\b/;

export function checkInput(message) {
  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(message)) {
      return "Prompt injection was detected and the request was blocked.";
    }
  }
  if (PII_PATTERN.test(message)) {
    return "The message may contain payment card data and was blocked.";
  }
  return null;
}
