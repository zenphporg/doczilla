# .claude

Project-scoped configuration for Claude Code. Committed, so it is shared rather than personal
(personal skills live in `~/.claude/skills`).

```
.claude/
├── plans/    long-lived plans. roadmap.md carries a Status section — read it first.
└── skills/   repeatable procedures, one directory each, containing SKILL.md
```

## plans/

- **`roadmap.md`** — the rebuild plan and its current state. Tick items off as they land; it is
  the handoff between sessions.

## skills/

A skill is for a procedure that repeats. A one-off migration belongs in `plans/` instead — it
needs state, not instructions.

- **`convert-component-to-ts`** — the Stage 2.4 per-component conversion loop.

To add one: create `.claude/skills/<name>/SKILL.md` with `name` and `description` frontmatter.
The description decides when it gets picked up, so describe the trigger, not the implementation.
