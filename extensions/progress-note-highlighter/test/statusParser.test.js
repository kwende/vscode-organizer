const assert = require("assert");
const {
  findCurrentFocusRanges,
  findDoneOwnerEdits,
  findNewDoneLineNumbers,
  findUnresolvedAwaitLines,
} = require("../statusParser");

const waitNote = [
  "[ ] TASK: open wait",
  "    - AWAIT @(2026-07-29 09:00:00): still waiting",
  "",
  "[x] TASK: resolved wait",
  "    - AWAIT @(2026-07-29 09:01:00): waiting",
  "    - DONE @(2026-07-29 09:02:00): complete",
  "",
  "[A] TASK: returned, then waiting again",
  "    - AWAIT @(2026-07-29 09:03:00): waiting",
  "    - RETURN @(2026-07-29 09:04:00): continue",
  "    - AWAIT @(2026-07-29 09:05:00): waiting again",
  "",
  "[ ] TASK: nested completion",
  "    [ ] TASK: child",
  "        - AWAIT @(2026-07-29 09:06:00): waiting",
  "    - DONE @(2026-07-29 09:07:00): parent completed it",
  "",
  "[x] TASK: unrelated completion",
  "    - DONE @(2026-07-29 09:08:00): must not resolve prior tasks",
].join("\r\n");

assert.deepStrictEqual(findUnresolvedAwaitLines(waitNote), [1, 10]);

const checkboxWaitNote = [
  "[ ] DELIVERABLE: explicit watch state",
  "    [ ] AWAIT @(2026-08-24 09:34:16): still waiting",
  "    - RETURN @(2026-08-24 09:40:00): prose alone does not close it",
  "    [x] AWAIT @(2026-08-24 09:41:00): explicitly resolved",
  "    - [ ] AWAIT @(2026-08-24 09:42:00): forgiving list alias",
].join("\r\n");

assert.deepStrictEqual(findUnresolvedAwaitLines(checkboxWaitNote), [1, 4]);

const focusNote = [
  "[ ] TASK: not current",
  "    [*] TASK: current focus",
  "[*] DELIVERABLE: another explicit focus",
  "This inline [*] marker does not count.",
].join("\r\n");

assert.deepStrictEqual(findCurrentFocusRanges(focusNote), [
  {
    lineNumber: 1,
    startCharacter: 4,
    endCharacter: 27,
  },
  {
    lineNumber: 2,
    startCharacter: 0,
    endCharacter: 39,
  },
]);

const doneNote = [
  "[ ] DELIVERABLE: parent",
  "    [*] TASK: nested active task",
  "        - DONE @(2026-08-18 10:00:00): close the nested task",
  "    [ ] TASK: nested task that remains open",
  "    - DONE @(2026-08-18 10:01:00): close the parent",
  "",
  "[x] TASK: already complete",
  "    - DONE @(2026-08-18 10:02:00): do not bubble to a parent",
  "",
  "[A] INTERRUPTION: waiting",
  "    - DONE @(2026-08-18 10:03:00): close any non-x state",
  "",
  "[ ] TASK: exact marker required",
  "    - DONE: missing timestamp opener",
  "",
  "[ ] DELIVERABLE: open parent",
  "    [x] TASK: completed child",
  "        - DONE @(2026-08-18 10:04:00): do not complete the parent",
].join("\r\n");

assert.deepStrictEqual(findDoneOwnerEdits(doneNote), [
  {
    lineNumber: 1,
    startCharacter: 4,
    endCharacter: 7,
    newText: "[x]",
  },
  {
    lineNumber: 3,
    startCharacter: 4,
    endCharacter: 7,
    newText: "[x]",
  },
]);

const awaitBeforeTaskNote = [
  "[-] DELIVERABLE: Close PR",
  "    [x] TASK @(2026-08-24 09:33:48): Get comment resolved",
  "        [ ] AWAIT @(2026-08-24 09:34:16): wait for reply",
  "- DONE @(2026-08-24 11:33:46): reply handled",
].join("\r\n");

assert.deepStrictEqual(findDoneOwnerEdits(awaitBeforeTaskNote), [
  {
    lineNumber: 2,
    startCharacter: 8,
    endCharacter: 11,
    newText: "[x]",
  },
]);

const completedAwaitBeforeTaskNote = [
  "[-] DELIVERABLE: Close PR",
  "    [ ] TASK @(2026-08-24 09:33:48): Get comment resolved",
  "        [x] AWAIT @(2026-08-24 09:34:16): reply arrived",
  "- DONE @(2026-08-24 11:33:46): task handled",
].join("\r\n");

assert.deepStrictEqual(findDoneOwnerEdits(completedAwaitBeforeTaskNote), [
  {
    lineNumber: 1,
    startCharacter: 4,
    endCharacter: 7,
    newText: "[x]",
  },
]);

const repeatedDoneNote = [
  "[-] DELIVERABLE: Close PR",
  "    [ ] TASK: Handle feedback",
  "        [ ] AWAIT @(2026-08-24 09:34:16): wait for reply",
  "- DONE @(2026-08-24 11:33:46): reply handled",
  "- DONE @(2026-08-24 11:35:00): task handled",
].join("\r\n");

assert.deepStrictEqual(findDoneOwnerEdits(repeatedDoneNote), [
  {
    lineNumber: 2,
    startCharacter: 8,
    endCharacter: 11,
    newText: "[x]",
  },
  {
    lineNumber: 1,
    startCharacter: 4,
    endCharacter: 7,
    newText: "[x]",
  },
]);

const boundedDoneNote = [
  "[ ] TASK: previous work must remain open",
  "[-] DELIVERABLE: current work",
  "- DONE @(2026-08-24 11:33:46): nothing actionable here",
].join("\r\n");

assert.deepStrictEqual(findDoneOwnerEdits(boundedDoneNote), []);

assert.deepStrictEqual(findDoneOwnerEdits(doneNote, new Set([2])), [
  {
    lineNumber: 1,
    startCharacter: 4,
    endCharacter: 7,
    newText: "[x]",
  },
]);

const beforeDoneMacro = [
  "[ ] TASK @(2026-08-26 11:09:57): Do a broader search",
  "    [ ] AWAIT @(2026-08-26 11:10:41): waiting on analysis",
  "        - searching for deeper errors",
].join("\r\n");

const afterDoneMacro = [
  beforeDoneMacro,
  "        - DONE @(2026-08-26 11:14:39):",
].join("\r\n");

assert.deepStrictEqual(
  findNewDoneLineNumbers(beforeDoneMacro, afterDoneMacro),
  [3]
);

assert.deepStrictEqual(findDoneOwnerEdits(afterDoneMacro, new Set([3])), [
  {
    lineNumber: 1,
    startCharacter: 4,
    endCharacter: 7,
    newText: "[x]",
  },
]);

const afterAwaitAutoCheck = afterDoneMacro.replace(
  "[ ] AWAIT",
  "[x] AWAIT"
);

assert.deepStrictEqual(
  findNewDoneLineNumbers(afterDoneMacro, afterAwaitAutoCheck),
  []
);

const afterTypingDescription = afterAwaitAutoCheck.replace(
  "11:14:39):",
  "11:14:39): there is no evidence of boot looping"
);

assert.deepStrictEqual(
  findNewDoneLineNumbers(afterAwaitAutoCheck, afterTypingDescription),
  []
);

assert.deepStrictEqual(
  findDoneOwnerEdits(afterTypingDescription, new Set()),
  []
);

console.log("progress-note parser tests passed");

