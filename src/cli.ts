#!/usr/bin/env node
import { ask } from './feature.js';
import { resolveMode } from './lib/provider.js';

async function main(): Promise<void> {
  const [, , command, ...rest] = process.argv;

  if (command !== 'ask' || rest.length === 0) {
    console.log('Usage: npm run ask "your question here"');
    console.log('       AI_MODE=openai OPENAI_API_KEY=sk-... npm run ask "..."  (real LLM)');
    process.exit(rest.length === 0 ? 1 : 0);
  }

  const question = rest.join(' ');
  const result = await ask(question);

  console.log(`\nmode: ${resolveMode()}`);
  console.log(`\nQ: ${question}`);
  console.log(`\nA: ${result.answer}\n`);
  console.log('Sources:');
  for (const s of result.sources) console.log(`  - ${s.title} (${s.source})`);
  console.log(`\n[${result.latencyMs}ms · $${result.costUsd.toFixed(6)}]`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
