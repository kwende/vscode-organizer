# AGENTS.md

## Purpose

This repository is the canonical source for Ben's VS Code progress-note
workflow. A user should be able to ask an agent to extend the organizer without
remembering where VS Code stores extensions or keybindings.

Do not treat the installed copies under
`%USERPROFILE%\.vscode\extensions\` as source code. Make changes here, test
them, increment the affected extension version, and run
`scripts\Install.ps1`.

## Repository layout

| Path | Purpose |
|---|---|
| `config/keybindings.json` | Canonical organizer keyboard shortcuts |
| `docs/note-format.md` | Status syntax and parser semantics |
| `examples/progress-note.txt` | Sanitized acceptance-test example |
| `extensions/progress-note-highlighter/` | `AWAIT` and `[*]` decorations |
| `extensions/codex-deeplinks/` | Clickable `codex://threads/...` links |
| `scripts/Test.ps1` | Pure parser/link tests and syntax validation |
| `scripts/Install.ps1` | Package, install, and optionally merge shortcuts |
| `scripts/Install-Keybindings.ps1` | Idempotent keybinding merge |

## Established note syntax

Section headers begin with a bracketed status:

```text
[ ] TASK: not started
[-] DELIVERABLE: active
[A] TASK: awaiting something
[*] TASK: current focus
[x] TASK: complete
```

Active waits are explicit checkable entries. `DONE` is the current lifecycle
item; `RETURN` remains legacy syntax:

```text
[ ] AWAIT @(timestamp): waiting
[x] AWAIT @(timestamp): no longer waiting
- RETURN @(timestamp): waiting ended; continue work
- DONE @(timestamp): waiting ended and work is complete
```

Semantic invariants:

1. For the current syntax, `[ ] AWAIT` is highlighted and `[x] AWAIT` is not.
   A newly introduced `DONE` checks the nearest open `AWAIT` or `TASK` above
   it exactly once. Typing or editing its description does not advance again.
2. Legacy `- AWAIT` entries remain supported; `RETURN` and `DONE` resolve those
   entries using the historical indentation rules.
3. `DONE` is used for both wait resolution and task completion. Already-closed
   entries are skipped so repeated `DONE` markers can move upward.
4. A `DELIVERABLE` or `INTERRUPTION` boundary prevents a later `DONE` from
   clearing an older work section. Those boundary markers are not implicitly
   completed.
5. The yellow `AWAIT` decoration starts at `[ ] AWAIT`, excludes indentation, and
   ends with the line's text.
6. The blue `[*]` decoration starts at `[*]`, excludes indentation, and ends
   with the line's text.
7. Multiple `[*]` lines are allowed and all are highlighted.
8. Ordinary `.txt` files remain the primary format. Do not introduce a custom
   language/file extension unless a requested feature genuinely requires one.

## Current implementation details

The progress extension keeps the historical extension ID
`brush.progress-await-highlighter` so updates replace earlier installs. The
current parser accepts both `[ ] AWAIT` and `- [ ] AWAIT`; the form without the
leading dash is canonical because it matches other progress-note statuses.

VS Code text decorations do not support CSS keyframe declarations. The current
focus pulse is simulated with 24 pre-created decoration types whose opacity
follows a cosine curve. A 200 ms timer advances them for a 4.8-second cycle.
Editors with no `[*]` range are excluded from the timer's repaint map.

Both parsers are pure CommonJS modules so they can be tested with plain Node.js
without launching an Extension Development Host.

## Change workflow

1. Read this file and `docs/note-format.md`.
2. Inspect `git status` and preserve unrelated user changes.
3. Change source under `extensions/`, never the installed extension directory.
4. Add or update pure parser tests.
5. Increment the changed extension's `version` in `package.json`.
6. Run:

   ```powershell
   .\scripts\Test.ps1
   .\scripts\Install.ps1
   ```

7. Confirm `code --list-extensions --show-versions` reports the new version.
8. Tell the user to run `Developer: Reload Window`.

Use CRLF line endings for repository text files.

## Safety and scope

- Do not commit real daily notes; they may contain private operational links or
  customer context. Use sanitized examples.
- Do not overwrite the complete VS Code user `keybindings.json`.
  `Install-Keybindings.ps1` appends only missing organizer snippets and creates
  a backup first.
- Do not change existing shortcut chords or marker semantics unless the user
  asks.
- Do not commit `.vsix` artifacts; `scripts\Install.ps1` writes them beneath
  `.artifacts\`, which is ignored.
- Do not commit, push, or publish to a marketplace unless the user explicitly
  requests it.

