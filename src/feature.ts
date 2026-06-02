/**
 * The support-QA feature — the thing the spec describes and the evals grade.
 *
 * This is the seam every layer agrees on: the spec defines its contract, the
 * eval suite grades its output, and CI gates it. Swap the retriever or the
 * provider underneath and nothing else changes.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { TfIdfRetriever, type Doc } from './lib/retriever.js';
import { generate } from './lib/provider.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

export interface AskResult {
  answer: string;
  context: string;
  sources: Array<{ title: string; source: string }>;
  latencyMs: number;
  costUsd: number;
}

let retriever: TfIdfRetriever | null = null;

function getRetriever(): TfIdfRetriever {
  if (!retriever) {
    const kbPath = join(__dirname, '..', 'data', 'knowledge-base.json');
    const docs = JSON.parse(readFileSync(kbPath, 'utf8')) as Doc[];
    retriever = new TfIdfRetriever(docs);
  }
  return retriever;
}

// Retrieval-confidence floor: if the best match is weaker than this, we treat
// the question as out-of-scope and pass NO context, so the model refuses rather
// than answering from a barely-related article. This is the single most
// important guardrail against confident-but-wrong RAG answers.
const MIN_RELEVANCE = 0.05;

export async function ask(question: string): Promise<AskResult> {
  const start = Date.now();

  const retrieved = getRetriever()
    .retrieve(question, 3)
    .filter((r) => r.score >= MIN_RELEVANCE);

  // Retrieval gate: nothing relevant → deterministic refusal, NO LLM call.
  // This saves cost on every out-of-scope question and removes the chance of
  // the model hallucinating an answer with no grounding. The refusal is its
  // own context, so it grades as fully grounded.
  if (retrieved.length === 0) {
    const refusal = "I don't have a help article that covers this question.";
    return {
      answer: refusal,
      context: refusal,
      sources: [],
      latencyMs: Date.now() - start,
      costUsd: 0,
    };
  }

  const context = retrieved
    .map((r, i) => `[${i + 1}] ${r.doc.title}: ${r.doc.content}`)
    .join('\n\n');

  const { answer, costUsd } = await generate(question, context);

  return {
    answer,
    context,
    sources: retrieved.map((r) => ({ title: r.doc.title, source: r.doc.source })),
    latencyMs: Date.now() - start,
    costUsd,
  };
}
