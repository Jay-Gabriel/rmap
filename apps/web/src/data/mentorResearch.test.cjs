const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const dataSrc = fs.readFileSync(path.join(__dirname, 'mentorResearch.ts'), 'utf8');

test('mentorResearch contains 3 tabs with valid https sources and excludes internal crawl stats', () => {
  assert.match(dataSrc, /id: 'gap'/);
  assert.match(dataSrc, /id: 'modes'/);
  assert.match(dataSrc, /id: 'criteria'/);
  const urls = dataSrc.match(/url: 'https:\/\/[^']+'/g) || [];
  assert.ok(urls.length >= 15, `expected >= 15 https citations, got ${urls.length}`);
  assert.doesNotMatch(dataSrc, /\b(319|108|serpapi|crawl)\b/i);
});
