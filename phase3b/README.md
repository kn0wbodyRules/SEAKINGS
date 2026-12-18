# Phase 3B · Seakings multilingual intent evaluation

This is a private benchmark. The public chat and production bindings are unchanged. No customer conversations or model training are involved.

Run from the repository root without network access or AI charges.

    node phase3b/report.mjs
    node --test phase3b/router.test.mjs phase3a/guard.test.mjs test.mjs

## Measurements

72 synthetic scenarios have English, Tamil and Tanglish versions. The first 60 scenarios were used during development. The last 12 were written separately and scored once before subsequent corrections. These are correlated translations, not 216 independent customers. Exact match requires intent, flavour, format, maximum rupee budget and exclusion to all match. Null results count as failures.

| Run | Intent | Exact | AI requests | Median ms | p95 ms |
| --- | --- | --- | --- | --- | --- |
| Phase 3A Gemma classifier | 157/180 | 154/180 | 180 | 653 | 10319 |
| First router | 176/180 | 174/180 | 21 | 15 | 891 |
| Revised router | 180/180 | 180/180 | 9 | 6 | 40 |
| Revised router on new scenarios | 32/36 | 31/36 | 23 | 731 | 3043 |

Each JSONL file records one run. The report reads recorded predictions without making requests. Raw uses phase3a/intent.mjs. Hybrid-v1 uses router-v1.mjs. Hybrid and fresh measured the revised router before the final regression fixes. The current router adds reception and location wording, distinguishes a finished show from sold-out stock, and handles an indirect chocolate exclusion. The development score is optimistic. Fresh results were 9/12 English, 12/12 Tamil and 10/12 Tanglish. Three requests hit the deadline, one used a guest count as a budget and one missed recommendation intent while retaining the exclusion. All five now pass locally. A new independent sample is needed for a new accuracy estimate.

Timing includes local Wrangler HTTP and remote Workers AI when needed, with four clients in flight. It measures classification only. The three-second deadline stops waiting and requests shop help. It does not cancel or guarantee zero charge for outstanding inference. All 21 allergy or ingredient examples were routed to shop help. No automated response is authorized by review_intent. A production integration would need verified menu checks, privacy filtering, rate limits and human handoff. The schema supports five flavours, four formats and one exclusion. Complex requests need further testing.

## Optional cloud run

Workers AI uses the authenticated account's allowance. Verify the Workers Free plan and remaining daily allowance before running. The runner's estimated neuron guard is not an account-wide billing control. Missing usage is counted as 12 neurons, including timeouts. Use Cloudflare usage for actual totals. Never deploy this harness.

In a separate scratch checkout, move the selected JSONL log aside first since the CLI skips recorded IDs. Start local Wrangler with node_modules/.bin/wrangler dev --config phase3b/wrangler.jsonc --ip 127.0.0.1 --port 8790 and use a separate shell with SEAKINGS_FREE_CONFIRMED=yes only after checking allowance. Run node phase3b/run.mjs with no flag for baseline, --hybrid for current development results or --fresh for the extra scenarios. Restart Wrangler between passes to clear duplicate protection. Shut down when done. No live rerun is needed for the offline checks above.
