# ADR-0001: In-Memory TF-IDF for v1, pgvector Later

**Status:** Accepted
**Date:** 2026-06-02 (Day 1)
**Deciders:** @ruchit07

---

## Context

The support-QA feature needs retrieval. The knowledge base is small (single-digit to low-hundreds of articles). We want the workflow to be runnable by anyone who clones the repo — including in CI — without provisioning a database or holding an API key.

## Decision

Use an **in-memory TF-IDF retriever** for v1 (`src/lib/retriever.ts`), behind a stable `retrieve(query, topK)` interface.

Pair it with a **two-mode provider** (`src/lib/provider.ts`): a deterministic offline mock by default, real OpenAI when `AI_MODE=openai`.

## Consequences

**Good:**
- The entire workflow runs offline, deterministically, in seconds — clone, `npm install`, `npm test`. A CTO can evaluate it in 10 minutes.
- CI needs no secrets and is fully reproducible.
- The retrieval interface is identical to a production vector pipeline, so swapping it later changes one file.

**Bad:**
- TF-IDF misses semantic matches (synonyms, paraphrases) that embeddings catch. Fine for a small, keyword-rich KB; inadequate at scale or for fuzzy queries.
- In-memory means the index is rebuilt per process and doesn't persist.

## When to revisit

Move to the **pgvector + hybrid-search** pipeline from
[ai-native-app-blueprint](https://github.com/ruchit07/ai-native-app-blueprint/tree/main/packages/rag) when:
- the KB exceeds a few hundred articles, OR
- users ask paraphrased/semantic questions TF-IDF can't match, OR
- you need the index to persist across processes.

The spec and the eval suite don't change when you do — that's the payoff of the stable interface.
