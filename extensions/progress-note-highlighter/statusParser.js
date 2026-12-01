const lifecyclePattern = /^(\s*)-\s+(AWAIT|RETURN|DONE)\s+@\(([^)\r\n]+)\)/i;
const checkboxAwaitPattern = /^(\s*)(?:-\s+)?\[([ x])\]\s+AWAIT\s+@\(/i;
const sectionPattern =
  /^(\s*)\[([^\]\r\n]+)\]\s+(TASK|DELIVERABLE|INTERRUPTION)\b/i;
const currentFocusPattern = /^(\s*)\[\*\](?:\s+|$)/;

const getIndent = (whitespace) =>
  whitespace.replace(/\t/g, "    ").length;

const parseMarkers = (lines) => {
  const markers = [];

  lines.forEach((line, lineNumber) => {
    const checkboxAwaitMatch = checkboxAwaitPattern.exec(line);

    if (checkboxAwaitMatch) {
      const statusStartCharacter = line.indexOf("[", checkboxAwaitMatch[1].length);

      markers.push({
        kind: "AWAIT",
        indent: getIndent(checkboxAwaitMatch[1]),
        lineNumber,
        explicitlyResolved: checkboxAwaitMatch[2].toLowerCase() === "x",
        statusStartCharacter,
        statusEndCharacter: statusStartCharacter + 3,
      });
      return;
    }

    const lifecycleMatch = lifecyclePattern.exec(line);

    if (lifecycleMatch) {
      markers.push({
        kind: lifecycleMatch[2].toUpperCase(),
        indent: getIndent(lifecycleMatch[1]),
        lineNumber,
        timestamp: lifecycleMatch[3].trim(),
      });
      return;
    }

    const sectionMatch = sectionPattern.exec(line);

    if (sectionMatch) {
      markers.push({
        kind: "SECTION",
        indent: getIndent(sectionMatch[1]),
        lineNumber,
        sectionKind: sectionMatch[3].toUpperCase(),
        status: sectionMatch[2],
        statusStartCharacter: sectionMatch[1].length,
        statusEndCharacter:
          sectionMatch[1].length + sectionMatch[2].length + 2,
      });
    }
  });

  return markers;
};

const findOwner = (markers, markerIndex) => {
  const lifecycleMarker = markers[markerIndex];

  for (let index = markerIndex - 1; index >= 0; index -= 1) {
    const marker = markers[index];

    if (
      marker.kind === "SECTION" &&
      marker.indent < lifecycleMarker.indent
    ) {
      return marker;
    }
  }

  return null;
};

const findOwnerIndent = (markers, awaitIndex) => {
  const owner = findOwner(markers, awaitIndex);
  return owner?.indent ?? -1;
};

const isResolved = (markers, awaitIndex) => {
  const ownerIndent = findOwnerIndent(markers, awaitIndex);

  for (let index = awaitIndex + 1; index < markers.length; index += 1) {
    const marker = markers[index];

    if (marker.kind === "SECTION" && marker.indent <= ownerIndent) {
      return false;
    }

    if (
      (marker.kind === "RETURN" || marker.kind === "DONE") &&
      marker.indent >= ownerIndent
    ) {
      return true;
    }
  }

  return false;
};

const findUnresolvedAwaitLines = (documentText) => {
  const markers = parseMarkers(documentText.split(/\r?\n/));

  return markers
    .map((marker, index) => ({ marker, index }))
    .filter(
      ({ marker, index }) =>
        marker.kind === "AWAIT" &&
        marker.explicitlyResolved !== true &&
        (marker.explicitlyResolved === false || !isResolved(markers, index))
    )
    .map(({ marker }) => marker.lineNumber);
};

const findNewDoneLineNumbers = (previousText, currentText) => {
  const previousCounts = new Map();

  parseMarkers(previousText.split(/\r?\n/))
    .filter((marker) => marker.kind === "DONE")
    .forEach((marker) => {
      previousCounts.set(
        marker.timestamp,
        (previousCounts.get(marker.timestamp) ?? 0) + 1
      );
    });

  const currentCounts = new Map();
  const newLineNumbers = [];

  parseMarkers(currentText.split(/\r?\n/))
    .filter((marker) => marker.kind === "DONE")
    .forEach((marker) => {
      const occurrence = (currentCounts.get(marker.timestamp) ?? 0) + 1;
      currentCounts.set(marker.timestamp, occurrence);

      if (occurrence > (previousCounts.get(marker.timestamp) ?? 0)) {
        newLineNumbers.push(marker.lineNumber);
      }
    });

  return newLineNumbers;
};

const findDoneOwnerEdits = (documentText, candidateLineNumbers = null) => {
  const markers = parseMarkers(documentText.split(/\r?\n/));
  const candidateLines = candidateLineNumbers
    ? new Set(candidateLineNumbers)
    : null;
  const editsByLine = new Map();

  markers.forEach((marker, index) => {
    if (
      marker.kind !== "DONE" ||
      (candidateLines && !candidateLines.has(marker.lineNumber))
    ) {
      return;
    }

    let owner = null;

    for (let ownerIndex = index - 1; ownerIndex >= 0; ownerIndex -= 1) {
      const candidate = markers[ownerIndex];

      if (
        candidate.kind === "SECTION" &&
        (candidate.sectionKind === "DELIVERABLE" ||
          candidate.sectionKind === "INTERRUPTION")
      ) {
        break;
      }

      if (
        candidate.kind === "AWAIT" &&
        candidate.explicitlyResolved === false &&
        !editsByLine.has(candidate.lineNumber)
      ) {
        owner = candidate;
        break;
      }

      if (
        candidate.kind === "SECTION" &&
        candidate.sectionKind === "TASK" &&
        candidate.status.trim().toLowerCase() !== "x" &&
        !editsByLine.has(candidate.lineNumber)
      ) {
        owner = candidate;
        break;
      }
    }

    if (!owner) {
      return;
    }

    editsByLine.set(owner.lineNumber, {
      lineNumber: owner.lineNumber,
      startCharacter: owner.statusStartCharacter,
      endCharacter: owner.statusEndCharacter,
      newText: "[x]",
    });
  });

  return Array.from(editsByLine.values());
};

const findCurrentFocusRanges = (documentText) =>
  documentText
    .split(/\r?\n/)
    .map((line, lineNumber) => {
      const match = currentFocusPattern.exec(line);

      if (!match) {
        return null;
      }

      return {
        lineNumber,
        startCharacter: match[1].length,
        endCharacter: line.length,
      };
    })
    .filter((range) => range !== null);

module.exports = {
  findCurrentFocusRanges,
  findDoneOwnerEdits,
  findNewDoneLineNumbers,
  findUnresolvedAwaitLines,
};

