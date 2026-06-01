/**
 * LLM provider with two modes:
 *
 *  - mock (default): deterministic, offline, no API key. Synthesizes an answer
 *    by extracting the most relevant sentence(s) from the retrieved context.
 *    This makes the whole workflow runnable and the evals reproducible in CI
 *    without secrets.
 *
 *  - openai: real generation. Set OPENAI_API_KEY and AI_MODE=openai.
 *
 * The two-mode pattern is itself a lesson: your eval harness should be able to
 * run deterministically. A mock that returns grounded answers lets you test the
 * PIPELINE (retrieval, prompting, grading) separately from the MODEL.
 */

export interface GenerateResult {
  answer: string;
  costUsd: number;
}

const SYSTEM_PROMPT = `You are a support assistant. Answer ONLY from the provided context.
If the context does not contain the answer, say you don't have that information.
Be concise. Do not invent details.`;

export type AiMode = 'mock' | 'openai';

export function resolveMode(): AiMode {
  return process.env['AI_MODE'] === 'openai' && process.env['OPENAI_API_KEY']
    ? 'openai'
    : 'mock';
}

function mockGenerate(question: string, context: string): GenerateResult {
  if (!context.trim()) {
    return {
      answer: "I don't have that information in the provided context.",
      costUsd: 0,
    };
  }

  // Extractive synthesis: pick the sentences from context most relevant to the
  // question by keyword overlap. Deterministic and grounded by construction.
  const qTerms = new Set(
    question.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((t) => t.length > 2),
  );
  const sentences = context.split(/(?<=[.!?])\s+/).filter((s) => s.trim().length > 0);

  const scored = sentences
    .map((s) => {
      const terms = s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
      const overlap = terms.filter((t) => qTerms.has(t)).length;
      return { s, overlap };
    })
    .sort((a, b) => b.overlap - a.overlap);

  const top = scored.filter((x) => x.overlap > 0).slice(0, 2).map((x) => x.s.trim());
  if (top.length === 0) {
    return {
      answer: "I don't have that information in the provided context.",
      costUsd: 0,
    };
  }
  return { answer: top.join(' '), costUsd: 0 };
}

async function openaiGenerate(question: string, context: string): Promise<GenerateResult> {
  const { default: OpenAI } = await import('openai');
  const client = new OpenAI({ apiKey: process.env['OPENAI_API_KEY']! });
  const model = process.env['OPENAI_MODEL'] ?? 'gpt-4o-mini';

  const res = await client.chat.completions.create({
    model,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Context:\n${context}\n\nQuestion: ${question}` },
    ],
    temperature: 0.2,
    max_tokens: 300,
  });

  const answer = res.choices[0]?.message?.content ?? '';
  // gpt-4o-mini pricing: $0.15/1M prompt, $0.60/1M output
  const promptTok = res.usage?.prompt_tokens ?? 0;
  const outputTok = res.usage?.completion_tokens ?? 0;
  const costUsd = (promptTok / 1e6) * 0.15 + (outputTok / 1e6) * 0.6;

  return { answer, costUsd };
}

export async function generate(question: string, context: string): Promise<GenerateResult> {
  return resolveMode() === 'openai'
    ? openaiGenerate(question, context)
    : mockGenerate(question, context);
}
