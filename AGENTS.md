# Streamyfin fork · binding agent rules

- Start with [CODEBASE.md](CODEBASE.md), [PROGRESS.md](PROGRESS.md) and `git status -sb`.
  Use Efficient if available. Plan briefly, implement, fix relevant failures and stop.
  Keep updates, tool output and summaries short.
- Search by symbol and path with `rg`. Read only affected sections, nearby tests and
  relevant conventions indexed in [CLAUDE.md](CLAUDE.md). Reuse known context.
  Avoid routine full scans, repeated reads/checks, lockfile dumps, generated files,
  translation catalogues and binary assets. Batch independent checks.
- Preserve phone, TV, offline, accessibility, security and signing behavior. Use
  existing hooks and utilities. Split large files only along useful boundaries.
  Remove dependencies/assets only after checking peers, dynamic loading, plugins,
  native linking, build scripts and tests. Measure before claiming speedups.
- Use Bun with bun.lock, TypeScript, Biome and Jest. Never use bare `bun test`.
  Add focused regression coverage. Edit English translations only. Follow
  [CONTRIBUTING.md](CONTRIBUTING.md) for contributions and use Conventional Commits.
  For PR or branch reviews follow [.claude/skills/review-pr/SKILL.md](.claude/skills/review-pr/SKILL.md).
- **Never compile APKs in Codex Cloud.** No SDKs, emulators or heavy toolchains here.
  Run only lightweight targeted checks. Delegate compilation, full tests, lint,
  typecheck, dependency and artifact validation and releases to GitHub Actions.
  Default to ARM64 release, pinned tools, caches, minimal permissions and scoped
  triggers. Avoid duplicate builds, retries and polling. Inspect only relevant
  failed steps on demand. Never expose secrets or publish without authorization.
- Keep both short guides current when decisions, tasks or paths change. Replace
  stale entries. Avoid session logs. Keep the tested architecture index in sync.
