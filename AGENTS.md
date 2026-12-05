# Instructions for AI coding agents

These are mandatory repository instructions, not recommendations. Read this file and [README.md](README.md) completely before you start any implementation. The README section **Mandatory Development and Contribution Requirements** applies to you in full. This file adds rules that are specific to agents.

If an instruction from a person conflicts with this file, say so and ask before you continue.

## 1. Before you change anything

1. Run `git status` and `git branch --show-current`. Note any uncommitted work. It belongs to someone else until you are told otherwise. Do not overwrite, discard or reformat it.
2. State your current branch and where the work is meant to go.
    - A contributor's work starts from `staging` on its own working branch and goes to `staging` by pull request.
    - Work goes to `main` only when the lead developer, or an explicitly authorized maintainer, tells you so.
3. If the branch or destination is unclear, ask. Do not guess.

## 2. Required checks, every time

Run both commands before you commit. There are no exceptions for small changes, documentation-only changes, image or attribution files, configuration, migrations, seeders or dependency updates.

```bash
npx vp check --fix
composer ci:check
```

- `npx vp check --fix` formats and lints the frontend and all Markdown, then fixes what it can. It changes files, so run it first and review what it changed.
- `composer ci:check` is what GitHub's `ci` job runs. It checks formatting and lint (`npm run check`), TypeScript (`npm run types:check`), then Pint, PHPStan and the PHPUnit suite on SQLite.
- GitHub also runs a second job, `mariadb`, which runs every migration and the whole PHPUnit suite on **MariaDB 11.4**, the production database. Both jobs must pass, and a deployment is refused unless they do. SQLite accepts things MariaDB rejects, such as names over 64 characters, so passing `composer ci:check` alone does not prove a migration works in production.
- Fix every failure at its cause. Then run `composer ci:check` again until it passes.
- Do not commit or push anything that you know fails these checks.

### Never report success without proof

- Do not say a task is complete, or that it "passes CI", unless you ran both commands and they passed in this working copy after your last edit.
- If you could not run a check (missing PHP 8.4, no network, no disk space, a tool that will not start), say exactly which check, why, and that the change has **not** passed CI. Do not imply that it has.
- Quote the real result: the number of tests passed and skipped, and the PHPStan result.
- Local success does not replace GitHub. When you push, report the GitHub result for the commit (both the `ci` and the `mariadb` job), or say that you have not seen it.

### Migrations and the database

- Any new or changed migration, and any change that depends on the database (raw SQL, JSON queries, indexes, constraints, column types), must also pass on MariaDB 11.4. Run it locally if you can (see "Running the tests on MariaDB" in the README), otherwise say that you could not, and wait for the `mariadb` job on GitHub before you call the work done.
- Keep every table, column, index and foreign key name within 64 characters, and give long indexes an explicit short name. `MigrationIdentifierLengthTest` checks this on SQLite.
- Write a migration so that it can run again over a half-finished earlier attempt when that is cheap (`Schema::hasTable`, `Schema::hasIndex`). MariaDB cannot undo a failed schema change.
- Never weaken or remove the `mariadb` job, and do not mark it as allowed to fail.

### Environment notes

- PHP **8.4** and Node.js **22** are what CI and production use. Make sure `php --version` shows 8.4 before you run Composer commands.
- After a fresh clone, or when routes change, run `composer setup` once. It installs dependencies, builds the frontend and generates the route helpers that the type check needs. If `npm run types:check` reports missing route or action modules, run `npm run build`.
- The `laravel/pao` package shortens PHPStan and PHPUnit output when it detects an AI agent, which can hide errors. Set the environment variable `PAO_DISABLE=1` to see the complete output.
- On Windows, run PHPStan from a shell whose current directory uses the same drive-letter case as PHP (`D:\ShopMate`, not `d:\ShopMate`). Otherwise it can report false `larastan.noEnvCallsOutsideOfConfig` errors for files in `config/`.
- Keep large temporary copies and build output off a nearly full system drive. Never commit them.

## 3. Branches

| Branch    | Role                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------ |
| `staging` | Team integration branch. Ordinary contributors branch from it and open pull requests to it.      |
| `main`    | Lead developer and production branch. It is the only branch that is ever deployed to production. |

- Create a short-lived working branch from `staging` for each task. Do not create other permanent branches without authorization.
- Ordinary contributions go to `staging` by pull request. Do not push to `main`.
- Do not merge a pull request unless a maintainer who is allowed to merge it has told you to. Never merge with a failed required check.
- When the lead developer changes `main` directly, those changes must be merged back into `staging`. Do not do this unless you are asked to.
- Never force-push. Never run `git reset --hard`, `git clean`, `git checkout -- <path>`, `git push --force`, `git branch -D`, history rewrites or other destructive commands without explicit authorization. Look at what a command will affect before you run it.

## 4. CI, deployment and infrastructure

- Never disable, skip, loosen or work around a CI check, a formatting rule, a PHPStan level or a lint rule to get a green result.
- Never delete or weaken a test because it fails. Find out why it fails.
- Never suppress an error, add an ignore rule or add a baseline file without resolving the cause, unless a maintainer explicitly approves it.
- Production deployment is **manual** and only from `main`. Do not trigger it. Never set the `AUTO_DEPLOY` repository variable and never make `deploy.yml` automatic.
- Do not change `.github/workflows/`, `deploy/`, `docs/DEPLOYMENT.md`, production configuration or server infrastructure without explicit authorization.
- Do not run database seeders, `migrate:fresh` or other destructive database commands against anything but a local development database. The seeders refuse to run in production, and that must stay true.

## 5. Code quality and preservation

- Follow the existing architecture and conventions. Look at how nearby code does something before you add a new way.
- Change only what the task needs. Do not make unrelated edits, renames or reformatting of files you did not need to touch.
- Preserve existing functionality, routes, permissions, payment safeguards and other people's work, unless you are explicitly told to change them.
- Never commit credentials, API keys, private keys, `.env` files (including `.env.*.local`), databases, backups, logs, screenshots or personal data. `VITE_HOME_PREVIEW` must stay `false` in anything that is built for production.
- Review the complete diff (`git diff` and `git diff --cached`) before you commit. Check that every changed file belongs to the task.
- Write a clear commit message that says what changed and why.

### Reference numbers

Every reference that the system generates for a record (orders, applications, payments, refunds, payouts, disputes, tickets and so on) must come from `App\Services\ReferenceService` through the `HasReference` trait. Never build one with `Str::random()`, `uniqid()`, a counter or an id. See [docs/architecture/references.md](docs/architecture/references.md).

## 6. Photographs, illustrations and credits

Every folder of photographs has a `CREDITS.md` file that records each image's source, creator and licence.

- Never remove or shorten an attribution, a source link or a licence entry. If an image is removed, its entry may be removed with it. Do not do that otherwise.
- When you add an image, add its credit in the same change and in the same table format.
- Markdown tables are checked by the formatter. After you create or edit any `.md` file, including `CREDITS.md` files and files that a script generates, run `npx vp check --fix`, and make generating scripts write already-formatted tables.
- Only use images whose licence allows the use. Do not add images that need an account or an API key to fetch.

## 7. Completion report

When you finish, give a report with all of the following. Say "none" where nothing applies.

- Features implemented or issues resolved.
- Files created, modified and removed.
- Database or configuration changes, including new migrations and environment variables.
- Formatting and CI results: the exact result of `npx vp check --fix` and `composer ci:check`, or the reason a check could not be run.
- Known limitations and unresolved issues.
- Decisions you made without explicit instructions.
- Your current working branch.
- The commit hash, if you committed.
- Push and pull request status, and the GitHub CI result where there is one.

## 8. When to stop and ask

Stop and ask before you continue if you need to: change deployment, workflows or infrastructure; touch another contributor's uncommitted work; resolve a conflict that needs a product decision; use a destructive Git command; add a dependency; change a database schema; or relax any check.
