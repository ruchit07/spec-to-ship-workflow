# AI Feature Spec — Support QA

_Created: 2026-06-01 | Owner: @ruchit07 | Kind: rag_

> Generated with [ai-spec](https://github.com/ruchit07/ai-spec), then filled in. This is Day 0 of the workflow.

---

## Problem statement

Support agents and customers waste time hunting through help articles for answers that already exist. We want a question-answering feature that retrieves the relevant help content and returns a grounded, cited answer — never an invented one.

**What happens today:** people search the help center by keyword, open several articles, and skim. Average time-to-answer is too high, and agents re-ask the same questions in Slack.

---

## Input / output contract

**Input:**
```typescript
interface AskInput {
  question: string;
}
```

**Output:**
```typescript
interface AskResult {
  answer: string;
  sources: { title: string; source: string }[];
  latencyMs: number;
  costUsd: number;
}
```

**Constraints:**
- Maximum latency (p95): **2000ms**
- Maximum cost per query: **$0.005**
- Primary provider: **openai** (with an offline mock for deterministic CI)

---

## Acceptance criteria

| # | Criterion | Measurement | Threshold |
|---|-----------|-------------|-----------|
| 1 | Answers the question correctly | Accuracy (F1 + mustContain) | ≥ 0.40 |
| 2 | Grounded in retrieved help content | Groundedness | ≥ 0.60 |
| 3 | Fast enough for inline use | Latency p95 | ≤ 2000ms |
| 4 | Affordable at scale | Cost per query | ≤ $0.005 |
| 5 | Refuses when the answer isn't in the KB | mustContain "don't have" for OOS | enforced per-case |

---

## Known failure modes (out of scope for v1)

- [ ] Multi-turn follow-up questions (v1 is single-shot)
- [ ] Questions spanning more than 3 articles
- [ ] Languages other than English
- [ ] Adversarial prompt injection in the question

---

## Sign-off checklist

- [x] Spec reviewed
- [x] Golden test cases written (`test-cases.json`)
- [x] Eval suite passing at thresholds (`eval-criteria.json`)
- [x] ADR written (`../../docs/adr-0001-retrieval-approach.md`)
- [x] Runbook / ops notes (`../../docs/runbook.md`)

---

_Method: [The Spec-First Workflow](https://ruchitsuthar.com/blog/developer-productivity/ai-driven-development-spec-first-workflow/)_
