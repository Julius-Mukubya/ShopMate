# Instructions for Claude coding agents

Before you do any work in this repository, read and follow both files below. They contain mandatory repository rules, not suggestions. They are imported here so that you always have them in full.

@AGENTS.md
@README.md

Pay particular attention to **Mandatory Development and Contribution Requirements** in the README and to the checks in `AGENTS.md`:

```bash
npx vp check --fix
composer ci:check
```

Do not report a task as complete unless both commands passed after your last edit, or say plainly which check could not be run and why.

Keep personal or machine-specific instructions in `CLAUDE.local.md`, which Git ignores. Do not put them in this file.
