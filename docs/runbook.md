# Runbook — support-QA

Operational notes for the feature. In a real deployment this is where on-call starts.

---

## Day 7: what production observability looks like

The feature emits three numbers per query: **latency**, **cost**, and the **retrieval scores**. Wire them to your telemetry. The dashboards that matter:

| Panel | Query | Alert when |
|-------|-------|-----------|
| Cost per day | `sum(cost_usd)` grouped by day | Daily cost > budget × 1.2 |
| Latency p95 | `p95(latency_ms)` | p95 > 2000ms (the spec threshold) |
| Refusal rate | `count(answer ~ "don't have") / count(*)` | Spikes → KB has a gap or retrieval regressed |
| Eval drift | weekly `llm-eval` run score | Any metric drops below threshold |

## The eval drift alert (the most important one)

LLM features regress without code changes. Schedule the eval suite weekly:

```bash
npm run evals:generate     # run the feature over the golden set
npm run evals:grade        # grade with llm-eval-runner; non-zero exit on regression
```

If it fails: a model update, a prompt change, or a KB edit moved a metric below threshold. The report tells you which metric and which cases.

## Incident: refusal rate spiked

1. Pull the questions that got refusals from logs.
2. Check whether the KB actually covers them (gap) or retrieval failed to surface the right article (retrieval regression).
3. KB gap → add the article, re-run evals. Retrieval regression → check `retrieve()` scores for the failing questions.

## Incident: cost spiked

1. `sum(cost_usd)` by model — did a model change?
2. Check average tokens per query — did context size grow (KB articles got longer)?
3. The cost gate in `eval-criteria.json` should have caught this in CI. If it didn't, lower the budget and add the offending query as a test case.

## Switching to the real LLM

```bash
AI_MODE=openai OPENAI_API_KEY=sk-... npm run ask "How do I reset my password?"
```

Run the eval suite in `openai` mode before shipping a prompt change, so the graded numbers reflect the real model, not the mock.
