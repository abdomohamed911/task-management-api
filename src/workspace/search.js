// Search over the workspace.
//
// tools/build_index.py measures the corpus and writes data/index.json: the idf
// table, the average document length, the document count and the tokenizer rules.
// This module re-scores the live pages against that table on every query, so a
// block someone typed a second ago is searchable without a rebuild. A term that
// did not exist when the index was built gets its document frequency counted from
// the live corpus instead.
const fs = require('fs');
const path = require('path');
const store = require('./store');

const INDEX_PATH = path.join(__dirname, '..', '..', 'data', 'index.json');
const SNIPPET = 150;
const K1 = 1.5;
const B = 0.75;

let cached;

function loadIndex() {
  if (cached !== undefined) return cached;
  try {
    const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
    cached = index && index.idf ? index : null;
  } catch (error) {
    cached = null;
  }
  return cached;
}

function clearCache() {
  cached = undefined;
}

// Mirrors tools/index_text.py. tests/unit/tokenizer.test.js compares this with the
// token lists Python wrote, so the two cannot drift apart without a failing test.
function tokenize(text, rules = {}) {
  const stopwords = new Set(rules.stopwords || []);
  const minLength = rules.minLength || 2;
  const out = [];
  for (const piece of String(text || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)) {
    let token = piece;
    if (!token || token.length < minLength) continue;
    const stem = token.slice(0, -2);
    if (token.length > 3 && token.endsWith('ies')) token = `${token.slice(0, -3)}y`;
    else if (token.length > 4 && token.endsWith('es') && /(s|x|z|ch|sh)$/.test(stem)) token = stem;
    else if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) token = token.slice(0, -1);
    if (token.length < minLength || stopwords.has(token)) continue;
    out.push(token);
  }
  return out;
}

function countTerms(text, rules) {
  const counts = {};
  for (const token of tokenize(text, rules)) counts[token] = (counts[token] || 0) + 1;
  return counts;
}

function length(counts) {
  return Object.keys(counts).reduce((total, term) => total + counts[term], 0);
}

function liveCorpus(userId, rules) {
  const blocks = [];
  const titles = [];
  for (const page of store.workspace(userId).pages) {
    const titleCounts = countTerms(page.title, rules);
    titles.push({ id: page.id, tf: titleCounts, len: length(titleCounts) });
    for (const block of page.blocks) {
      const counts = countTerms(block.text, rules);
      blocks.push({ id: block.id, pageId: page.id, tf: counts, len: length(counts) });
    }
  }
  return { blocks, titles };
}

function snippet(text, terms) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= SNIPPET) return clean;
  const lower = clean.toLowerCase();
  let at = -1;
  for (const term of terms) {
    const found = lower.indexOf(term);
    if (found !== -1 && (at === -1 || found < at)) at = found;
  }
  if (at === -1) return `${clean.slice(0, SNIPPET)}...`;
  const start = Math.max(0, at - 50);
  return `${start > 0 ? '...' : ''}${clean.slice(start, start + SNIPPET)}${start + SNIPPET < clean.length ? '...' : ''}`;
}

function search(userId, query, { limit = 12 } = {}) {
  const started = Date.now();
  const index = loadIndex();
  const rules = index ? index.tokenizer : { stopwords: [], minLength: 2 };
  const terms = [...new Set(tokenize(query, rules))];
  const result = {
    query,
    terms,
    engine: index ? 'bm25, idf measured by tools/build_index.py' : 'term count, no index file',
    pages: [],
    blocks: [],
  };
  if (!terms.length) {
    result.took = Date.now() - started;
    return result;
  }

  const corpus = liveCorpus(userId, rules);
  const docs = corpus.titles.concat(corpus.blocks);
  const liveDf = {};
  for (const doc of docs) {
    for (const term of Object.keys(doc.tf)) liveDf[term] = (liveDf[term] || 0) + 1;
  }
  const N = index ? index.N : docs.length;
  const avgdl = index ? index.avgdl : docs.reduce((sum, doc) => sum + doc.len, 0) / (docs.length || 1);

  const idf = (term) => {
    if (index && index.idf[term] !== undefined) return index.idf[term];
    const df = liveDf[term] || 0;
    return Math.log(1 + (N - df + 0.5) / (df + 0.5));
  };

  const score = (doc) => {
    let total = 0;
    for (const term of terms) {
      const tf = doc.tf[term] || 0;
      if (!tf) continue;
      total += idf(term) * ((tf * (K1 + 1)) / (tf + K1 * (1 - B + (B * doc.len) / (avgdl || 1))));
    }
    return total;
  };

  const pageById = new Map(store.workspace(userId).pages.map((page) => [page.id, page]));

  result.pages = corpus.titles
    .map((doc) => ({ doc, value: score(doc) }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit)
    .map(({ doc, value }) => {
      const page = pageById.get(doc.id);
      return {
        id: doc.id,
        title: page ? page.title : '',
        score: Number(value.toFixed(3)),
        snippet: snippet(page ? page.title : '', terms),
      };
    });

  result.blocks = corpus.blocks
    .map((doc) => ({ doc, value: score(doc) }))
    .filter((row) => row.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, limit)
    .map(({ doc, value }) => {
      const page = pageById.get(doc.pageId);
      const block = page ? page.blocks.find((item) => item.id === doc.id) : null;
      return {
        blockId: doc.id,
        pageId: doc.pageId,
        pageTitle: page ? page.title : '',
        type: block ? block.type : 'paragraph',
        checked: block ? block.checked : false,
        priority: block ? block.priority : 'medium',
        dueDate: block ? block.dueDate : '',
        text: block ? block.text : '',
        snippet: snippet(block ? block.text : '', terms),
        score: Number(value.toFixed(3)),
      };
    });

  result.took = Date.now() - started;
  return result;
}

module.exports = { search, tokenize, loadIndex, clearCache };
