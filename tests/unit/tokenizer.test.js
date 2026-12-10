const fs = require('fs');
const path = require('path');
const { tokenize } = require('../../src/workspace/search');

// tools/build_index.py writes the tokens it produced for these sentences. If the
// JavaScript tokeniser ever stops matching the one that built the index, search
// weights and query terms would disagree, and this test says so.
const root = path.join(__dirname, '..', '..');
const samples = JSON.parse(fs.readFileSync(path.join(root, 'data', 'token_samples.json'), 'utf8'));
const rules = JSON.parse(fs.readFileSync(path.join(root, 'data', 'index.json'), 'utf8')).tokenizer;

describe('tokenizer parity with tools/index_text.py', () => {
  it.each(samples)('tokenises "$text" the way Python did', ({ text, tokens }) => {
    expect(tokenize(text, rules)).toEqual(tokens);
  });

  it('drops stopwords', () => {
    expect(tokenize('the of and a', rules)).toEqual([]);
  });

  it('keeps the singular form of a plural', () => {
    expect(tokenize('pages blocks stories', rules)).toEqual(['page', 'block', 'story']);
  });
});
