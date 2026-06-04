# spec-to-ship-workflow

> Shipping an AI feature the right way, start to finish — as a repo you can clone and run in 10 minutes, with **zero API keys**.

This is the complete lifecycle of an AI feature: spec → eval criteria → implementation → CI gate → production observability. It runs **offline and deterministically** by default (an in-memory retriever + a mock LLM), so you can read the code, run the tests, and grade the evals without provisioning anything. Flip one env var to run it against a real model.

**By [Ruchit Suthar](https://ruchitsuthar.com)** — Software Architect & Technical Leader.
📖 Method: [AI-Driven Development: The Spec-First Workflow](https://ruchitsuthar.com/blog/developer-productivity/ai-driven-development-spec-first-workflow/)

---

## The 7-day arc (read the git history)

Each commit is a day. Walk the history to see the discipline, not just the result.

| Day | What happens | Artifact |
|-----|--------------|----------|
| **0** | Write the spec **before any code** | [`specs/support-qa/spec.md`](specs/support-qa/spec.md) |
| **1** | Decide the architecture; record it | [`docs/adr-0001-retrieval-approach.md`](docs/adr-0001-retrieval-approach.md) |
| **2** | Write eval criteria + golden test cases **before the feature** | [`specs/support-qa/`](specs/support-qa/) |
| **3–5** | Implement against the spec | [`src/`](src/) |
| **6** | Wire CI: generate answers → grade → gate the merge | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) |
| **7** | Production observability + weekly eval-drift alert | [`docs/runbook.md`](docs/runbook.md) |

The order is the lesson. Most teams do 3–5 first and never do 0, 2, or 7.

---

## Run it (offline, no keys)

```bash
npm install

# Ask a question (mock mode — deterministic, free)
npm run ask "How do I reset my password?"

# Run the unit tests
npm test

# Generate eval answers, then grade them with llm-eval-runner
npm run evals:generate
pip install llm-eval-runner          # the grader
npm run evals:grade
```

Expected grading output:

```
Result: ✅ PASSED
Cases: 7/7 passed (100%)
Metrics:
  ✓ accuracy         ████████████████████  100.0% (≥ 40%)
  ✓ groundedness     ████████████████████  100.0% (≥ 60%)
  ✓ latency          ████████████████████  100.0% within p95 budget
```

## Run it against a real model

```bash
AI_MODE=openai OPENAI_API_KEY=sk-... npm run ask "How do I cancel my subscription?"
```

The retriever and the eval harness don't change — only the generator does. That separation is the whole point.

---

## What this demonstrates

Three things scale-up teams get wrong, and how the workflow prevents each:

1. **No system around the model** → there's a retrieval gate, a cost-free refusal path, latency/cost tracking, and a CI eval gate.
2. **No spec discipline** → the spec and the golden test cases exist *before* the implementation; CI fails if the feature drifts below threshold.
3. **The interesting bug** → the out-of-scope question ("What is the CEO's home address?") would, naively, get answered from a barely-related article. The **retrieval-confidence floor** (`src/feature.ts`) catches it: if nothing relevant is retrieved, the feature refuses *without calling the LLM* — saving cost and eliminating the hallucination. That guardrail is enforced by `tc-007` in the eval suite.

---

## How it fits the toolchain

This repo is the worked example that ties the others together:

- **[ai-spec](https://github.com/ruchit07/ai-spec)** generated the `spec.md`, `eval-criteria.json`, and seed `test-cases.json` (Day 0 / Day 2).
- **[llm-eval-runner](https://github.com/ruchit07/llm-eval-runner)** grades the answers and gates CI (Day 6).
- **[ai-native-app-blueprint](https://github.com/ruchit07/ai-native-app-blueprint)** is where the in-memory retriever graduates to a real pgvector + hybrid-search pipeline (the "when to revisit" in ADR-0001).

---

## Project layout

```
specs/support-qa/     spec.md, eval-criteria.json, test-cases.json   (Days 0, 2)
docs/                 adr-0001-retrieval-approach.md, runbook.md      (Days 1, 7)
data/                 knowledge-base.json                              (the corpus)
src/
  lib/retriever.ts    in-memory TF-IDF + stopwords (swappable)
  lib/provider.ts     mock | openai generator
  feature.ts          the support-QA feature (the graded seam)
  run-evals.ts        produces evals/results.json for the grader
  cli.ts              `npm run ask "..."`
.github/workflows/    ci.yml — test → generate → grade → gate         (Day 6)
```

---

## License

MIT
