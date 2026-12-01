# VS Code Organizer

Canonical source for Ben's lightweight progress-note workflow in VS Code.

The repository owns:

- timestamped progress-note keyboard shortcuts;
- automatic `[x]` completion of the nearest open `AWAIT` or `TASK` when `DONE`
  is added;
- unresolved `AWAIT` highlighting;
- pulsing `[*]` current-focus highlighting;
- clickable `codex://threads/...` links;
- tests and repeatable installation scripts.

Daily notes remain ordinary `.txt` files. No custom file format is required.

## Install or update

From PowerShell:

```powershell
cd D:\repos\vscode-organizer
.\scripts\Test.ps1
.\scripts\Install.ps1
```

Then run `Developer: Reload Window` from the VS Code command palette.

`Install.ps1` packages and installs both extensions and adds any missing
organizer shortcuts to the current VS Code user keybindings. It preserves
unrelated shortcuts and creates a timestamped backup before changing that file.

To install only the extensions:

```powershell
.\scripts\Install.ps1 -SkipKeybindings
```

## Keyboard shortcuts

All shortcuts begin with the `Ctrl+Alt+D` chord.

| Shortcut | Inserts |
|---|---|
| `Ctrl+Alt+D`, `T` | `[ ] TASK @(timestamp):` |
| `Ctrl+Alt+D`, `D` | `- DONE @(timestamp):` |
| `Ctrl+Alt+D`, `A` | `[ ] AWAIT @(timestamp):` |
| `Ctrl+Alt+D`, `R` | `- RETURN @(timestamp):` (legacy) |
| `Ctrl+Alt+D`, `N` | `@(timestamp)` |
| `Ctrl+Alt+D`, `I` | `[ ] INTERRUPTION @(timestamp):` |

The canonical definitions are in
[`config/keybindings.json`](config/keybindings.json).

## Note behavior

```text
[x] TASK @(2026-07-29 11:48:18): Current focus
    [x] AWAIT @(2026-07-29 11:50:00): Waiting for review
    - DONE @(2026-07-29 12:05:00): Review arrived
    - DONE @(2026-07-29 12:30:00): Task finished
```

- `[*]` marks the current focus with a text-width, slowly pulsing blue highlight.
- An active `[ ] AWAIT` gets a text-width yellow highlight.
- Changing it to `[x] AWAIT` removes the highlight. Adding `DONE` performs that
  edit automatically when the wait is the nearest open entry above it.
- Legacy `- AWAIT` entries retain their historical `RETURN`/`DONE` resolution
  behavior.
- Adding `DONE` changes the nearest open `AWAIT` or `TASK` above it to `[x]`
  exactly once; editing that same `DONE` line does not advance again.
- Repeated `DONE` entries move upward through open waits and tasks.
- `RETURN` remains supported for older notes; use `DONE` for new work.

See [`docs/note-format.md`](docs/note-format.md) for the parser rules.

## Settings

```json
{
  "progressAwaitHighlighter.enabled": true,
  "progressAwaitHighlighter.currentFocusPulse": true
}
```

Set `currentFocusPulse` to `false` for a static blue highlight.

