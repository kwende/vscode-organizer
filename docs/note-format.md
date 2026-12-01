# Progress-note format

Progress notes are indentation-based plain text. The extension recognizes only
the exact structural markers described here; prose containing words such as
`await` or an inline `[*]` remains untouched.

## Sections

A section begins when a line starts with a bracketed status followed by one of
these nouns:

```text
[ ] TASK
[-] DELIVERABLE
[A] INTERRUPTION
[*] TASK
[x] TASK
```

The character inside the brackets is human-facing state. Only `[*]` has visual
semantics in the extension: it marks current focus.

## Current focus

The current-focus parser matches `[*]` only at the beginning of the logical
line, after optional indentation:

```text
    [*] TASK @(2026-07-29 11:48:18): Address PR concerns.
```

The blue decoration covers `[*]` through the final text character. Leading
indentation and the unused remainder of the editor row are not decorated.

The default pulse changes only decoration opacity. It never edits the document.

## Wait lifecycle

An active `AWAIT` is an unchecked entry with a timestamp:

```text
    [ ] AWAIT @(2026-07-29 12:00:00): waiting for review
```

While active, its yellow decoration covers `[ ] AWAIT` through the final text
character. Leading indentation and the unused remainder of the editor row are
not decorated.

Change the checkbox when the wait is no longer active:

```text
    [x] AWAIT @(2026-07-29 12:00:00): waiting for review
```

Use `DONE` to record that the nearest open wait or task has been handled:

```text
    - DONE @(2026-07-29 12:10:00): review arrived; work complete
```

When a line first becomes a valid `DONE`, the extension scans upward within
the current `DELIVERABLE` or `INTERRUPTION`. It checks the nearest still-open
`AWAIT` or `TASK`, whichever comes first:

```text
[ ] TASK @(2026-07-29 12:00:00): review the change
    [x] AWAIT @(2026-07-29 12:05:00): waiting for review
    - DONE @(2026-07-29 12:10:00): review complete
```

Already-complete entries are skipped, so another `DONE` can continue upward to
the next open `TASK`. The enclosing `DELIVERABLE` or `INTERRUPTION` is a hard
boundary and is never completed implicitly. Existing `DONE` lines are not
applied retroactively when a note opens.

Each `DONE` line applies exactly once. Continuing to type or later editing its
description does not apply it to another item.

`RETURN` remains recognized for compatibility with older notes, but new notes
should use `DONE` for both wait resolution and task completion.

For backward compatibility, the parser still recognizes legacy `- AWAIT`
entries. For those only, it finds the nearest preceding section with less
indentation and scans forward for `RETURN` or `DONE`, stopping unresolved if it
reaches a sibling or parent section first.

## Non-matches

These intentionally do not trigger decorations:

```text
Prose saying AWAIT without the "[ ] AWAIT @(...)..." form.
This inline [*] marker is explanatory.
[ ] AWAIT: missing the timestamp opener
```
