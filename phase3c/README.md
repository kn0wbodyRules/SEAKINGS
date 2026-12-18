# Harder multilingual routing evaluation

Run node phase3c/report.mjs to score archived JSONL predictions offline. Run node --test phase3c/regression.test.mjs phase3b/router.test.mjs phase3a/guard.test.mjs test.mjs for the current regression checks. Neither command invokes Workers AI.

| Stage | Exact | English | Tamil | Tanglish | Cloud calls | Median / p95 ms |
|---|---|---|---|---|---|---|
| Diagnostic | 24/36 | 8/12 | 9/12 | 7/12 | 31 | 865 / 3029 |
| Reserved | 59/60 | 19/20 | 20/20 | 20/20 | 7 | 15 / 690 |
| Post-freeze | 59/60 | 20/20 | 19/20 | 20/20 | 2 | 15 / 17 |

Exact requires intent, flavour, format, budget and exclusion. Null and timeout count as incorrect. Latency is sequential local Wrangler HTTP including remote inference when used, excluding UI, catalogue retrieval and answer generation. The three runs used different router revisions. The runner accepts synthetic fixture IDs on localhost only. Each log records first attempts and is protected against overwrite. Remote reruns consume allowance and require separate checks.

The diagnostic used fe8d026. The reserved messages were written before tuning but visible during development. After correcting delivery app routing, the router in 408c3ef was frozen before writing the final 20 scenarios in three languages. Its single miss was Tamil payment retry, handed off as unknown. The subsequent local fix distinguishes turning from ordering again. All 15 safety examples across the runs went to shop help.

These synthetic scenarios share an author and translation patterns. The final 95% target applies to observed exact match only. There is no independent customer validation, multi-turn memory test or assessment of recommendation quality here. No public integration.
