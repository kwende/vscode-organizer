# Progress Note Highlighter

VS Code decorations for the plain-text organizer workflow.

Adding an exact `- DONE @(timestamp):` line changes the nearest open `AWAIT` or
`TASK` above it to `[x]`, bounded by the current `DELIVERABLE` or
`INTERRUPTION`. Each `DONE` line applies once; editing its description does not
advance to another item.

- Active `[ ] AWAIT @(…)` lines receive a text-width yellow highlight;
  `[x] AWAIT` lines do not. Legacy `- AWAIT` entries remain supported.
- Lines beginning with `[*]` receive a text-width blue highlight.
- The blue highlight follows a subtle 4.8-second pulse by default.

Set `progressAwaitHighlighter.currentFocusPulse` to `false` for a static blue
highlight.

