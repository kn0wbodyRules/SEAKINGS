# Seakings Phase 3A, 18 December 2026

Private benchmark only. No customer endpoint or changes to the production Worker. Workers AI runs remotely via Wrangler; only synthetic numbered fixtures can be requested from loopback. The original Qwen3 30B endpoint returned Cloudflare error 5028 (deprecated). The replacement model is @cf/google/gemma-4-26b-a4b-it on Workers AI.

## Measured result
12 matched situations in three languages. Exact match requires intent, positive flavour, serving format, numeric budget and exclusion together. English 12/12, Tamil 10/12, Tanglish 11/12. Tamil party classified as availability. Tamil and Tanglish allergy outputs failed strict validation. Invalid responses count as failures. The benchmark does not test generated replies, real catalogue lookups, allergy safety or production reliability. Times include local proxy overhead. 65.67 neurons across the scored calls, plus about 1.96 for an initial format probe. The provider dashboard may lag.

Run node phase3a/report.mjs from the repository root to review stored scores offline. Run node --test phase3a/guard.test.mjs to check the separate prototype fallback without inference. The guard bypasses recognised safety requests and rejects invalid results. It is not comprehensive. Do not expose it publicly. A timeout limits waiting but does not cancel billing for an already started request.

## Optional fresh run (consumes included usage)
Check the account is Workers Free or has at least 500 unused daily neurons and no competing usage. No automatic paid upgrade is needed. After npm ci and Wrangler sign-in with AI permission, use two PowerShell terminals from the repository root.

    npx wrangler dev -c phase3a/wrangler.jsonc --ip 127.0.0.1 --port 8789

    $env:SEAKINGS_FREE_CONFIRMED="yes"
    node phase3a/run.mjs

Stop Wrangler with Ctrl+C. A run replaces results.json. The 36 fixed cases, 80 output tokens and local usage check bound this test only. Restarting the process resets the counter. No live AI spend cap is claimed. Before release evaluate unseen messages, safety, provider and model terms for minors, privacy and account-level budget controls.
