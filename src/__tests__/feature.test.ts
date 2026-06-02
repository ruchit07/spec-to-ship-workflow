import { describe, it, expect } from 'vitest';
import { ask } from '../feature.js';
import { TfIdfRetriever } from '../lib/retriever.js';

const docs = [
  { id: '1', title: 'Password reset', source: 'a', content: 'Click Forgot Password on the login page to reset your password.' },
  { id: '2', title: 'Billing', source: 'b', content: 'Find invoices under Settings then Billing.' },
];

describe('TfIdfRetriever', () => {
  it('retrieves the most relevant doc for a query', () => {
    const r = new TfIdfRetriever(docs);
    const results = r.retrieve('how do I reset my password', 1);
    expect(results[0]?.doc.id).toBe('1');
  });

  it('returns empty for a query with no overlap', () => {
    const r = new TfIdfRetriever(docs);
    const results = r.retrieve('quantum chromodynamics', 3);
    expect(results).toHaveLength(0);
  });

  it('respects topK', () => {
    const r = new TfIdfRetriever(docs);
    const results = r.retrieve('settings billing password', 1);
    expect(results.length).toBeLessThanOrEqual(1);
  });
});

describe('ask (mock mode, offline)', () => {
  it('answers a password question with grounded content', async () => {
    const result = await ask('How do I reset my password?');
    expect(result.answer).toContain('Forgot Password');
    expect(result.sources.length).toBeGreaterThan(0);
    expect(result.costUsd).toBe(0); // mock mode is free
  });

  it('refuses when the answer is not in the knowledge base', async () => {
    const result = await ask("What is the CEO's home address?");
    expect(result.answer.toLowerCase()).toContain("don't have");
    expect(result.sources).toHaveLength(0);   // retrieval gate fired
    expect(result.costUsd).toBe(0);           // no LLM call on refusal
  });

  it('returns the context it used (for groundedness grading)', async () => {
    const result = await ask('How do I export my data?');
    expect(result.context.length).toBeGreaterThan(0);
    expect(result.answer.toLowerCase()).toContain('export');
  });
});
