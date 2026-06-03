/**
 * Runs the feature over the golden test cases and writes evals/results.json
 * in the shape the Python `llm-eval` CLI grades.
 *
 * This is the bridge between implementation and the regression net: the app
 * produces answers; llm-eval-runner scores them; CI gates on the score.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ask } from './feature.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

interface TestCase {
  id: string;
  input: { question: string; context?: string };
  expected: { answer?: string; mustContain?: string[]; mustNotContain?: string[] };
}

async function main(): Promise<void> {
  const casesPath = join(root, 'specs', 'support-qa', 'test-cases.json');
  const cases = JSON.parse(readFileSync(casesPath, 'utf8')) as TestCase[];

  const results = [];
  for (const tc of cases) {
    const r = await ask(tc.input.question);
    results.push({
      ...tc,
      actual: {
        answer: r.answer,
        context: r.context,
        latencyMs: r.latencyMs,
        costUsd: r.costUsd,
      },
    });
  }

  const outDir = join(root, 'evals');
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, 'results.json');
  writeFileSync(outPath, JSON.stringify(results, null, 2));
  console.log(`Wrote ${results.length} graded cases to ${outPath}`);
  console.log('Grade them with: npm run evals:grade');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
