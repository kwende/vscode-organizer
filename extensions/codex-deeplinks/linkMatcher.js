const codexThreadPattern =
  /\bcodex:\/\/threads\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

const findCodexThreadLinks = (documentText) => {
  const links = [];
  let match;

  codexThreadPattern.lastIndex = 0;

  while ((match = codexThreadPattern.exec(documentText)) !== null) {
    links.push({
      startOffset: match.index,
      endOffset: match.index + match[0].length,
      uri: match[0],
    });
  }

  return links;
};

module.exports = {
  findCodexThreadLinks,
};

