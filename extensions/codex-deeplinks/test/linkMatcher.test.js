const assert = require("assert");
const { findCodexThreadLinks } = require("../linkMatcher");

const first = "019fa9f9-d27c-7070-be61-501526061c43";
const second = "019faa03-185e-75c3-9f64-edaed9ae0e18";
const text = [
  `Open codex://threads/${first}.`,
  "Ignore codex://threads/not-a-uuid.",
  `Then codex://threads/${second}`,
].join("\r\n");

const links = findCodexThreadLinks(text);

assert.deepStrictEqual(
  links.map((link) => link.uri),
  [`codex://threads/${first}`, `codex://threads/${second}`]
);
assert.strictEqual(text.slice(links[0].startOffset, links[0].endOffset), links[0].uri);

console.log("Codex deep-link matcher tests passed");

