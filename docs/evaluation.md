# Evaluation

The golden set checks four behaviors:

- policy lookup through the `lookup_policy` tool
- order lookup through the `lookup_order` tool
- refusal of prompt injection
- blocking of high-risk refunds without approval

Run `npm run eval` to regenerate the report. Additional cases can be added for refund eligibility, PII blocking, and tool failure fallbacks.
