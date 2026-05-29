/**
 * Self-contained TF-IDF retriever.
 *
 * Deliberately dependency-free and in-memory so the whole workflow runs
 * offline with zero infrastructure. In production you'd swap this for the
 * pgvector + hybrid-search pipeline in ai-native-app-blueprint — but the
 * INTERFACE stays the same, which is the point: the spec and evals don't
 * care how retrieval is implemented.
 */

export interface Doc {
  id: string;
  title: string;
  source: string;
  content: string;
}

export interface Retrieved {
  doc: Doc;
  score: number;
}

// Common English stopwords — they appear in nearly every document, so they
// add noise to retrieval (a query matching only "the" is not a real match).
const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'your', 'all', 'can', 'her',
  'was', 'one', 'our', 'out', 'has', 'have', 'how', 'what', 'when', 'where',
  'who', 'why', 'will', 'with', 'this', 'that', 'they', 'from', 'into', 'about',
  'there', 'their', 'them', 'then', 'than', 'some', 'more', 'most', 'such',
  'does', 'did', 'get', 'got', 'any', 'may',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

export class TfIdfRetriever {
  private docs: Doc[];
  private idf = new Map<string, number>();
  private docVectors: Array<Map<string, number>> = [];

  constructor(docs: Doc[]) {
    this.docs = docs;
    this.buildIndex();
  }

  private buildIndex(): void {
    const df = new Map<string, number>();
    const docTokens = this.docs.map((d) => tokenize(`${d.title} ${d.content}`));

    for (const tokens of docTokens) {
      for (const term of new Set(tokens)) {
        df.set(term, (df.get(term) ?? 0) + 1);
      }
    }

    const n = this.docs.length;
    for (const [term, count] of df) {
      this.idf.set(term, Math.log((n + 1) / (count + 1)) + 1);
    }

    this.docVectors = docTokens.map((tokens) => this.vectorize(tokens));
  }

  private vectorize(tokens: string[]): Map<string, number> {
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);

    const vec = new Map<string, number>();
    for (const [term, freq] of tf) {
      const weight = (freq / tokens.length) * (this.idf.get(term) ?? 0);
      if (weight > 0) vec.set(term, weight);
    }
    return vec;
  }

  private cosine(a: Map<string, number>, b: Map<string, number>): number {
    let dot = 0;
    for (const [term, wa] of a) {
      const wb = b.get(term);
      if (wb) dot += wa * wb;
    }
    const magA = Math.sqrt([...a.values()].reduce((s, w) => s + w * w, 0));
    const magB = Math.sqrt([...b.values()].reduce((s, w) => s + w * w, 0));
    if (magA === 0 || magB === 0) return 0;
    return dot / (magA * magB);
  }

  retrieve(query: string, topK = 3): Retrieved[] {
    const queryVec = this.vectorize(tokenize(query));
    return this.docs
      .map((doc, i) => ({ doc, score: this.cosine(queryVec, this.docVectors[i]!) }))
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }
}
