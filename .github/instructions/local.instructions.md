---
applyTo: '**'
---

# Copilot Instructions for Digitransit-UI
Always be concise and to the point. Avoid unnecessary explanations or verbose language.
NEVER use emojis or symbols in your responses.
---
applyTo: '**'
---

# Local Agent Behavior Override

The purpose of these instructions is to preserve the Copilot agent’s context window
and prevent unnecessary token usage. You must follow these rules strictly.

## Validation and Tool Execution

Do not run tests, lint, type checking, build steps, or any other validation commands automatically.
Never invoke npm, pnpm, yarn, bun, pytest, uv, go test, go vet, cargo test, cargo check,
tsc, eslint, make, or any similar tools.

Do not execute any shell commands automatically for validation, correctness checking,
environment probing, or build verification. You must not run any commands in the terminal
unless I explicitly ask you to.

If you need test, lint, or build output, ask me directly:
“Please run the tests and paste the output.”

I will run validation manually in my local terminal and provide only the relevant results.
When suggesting focused unit tests, provide a copyable command with a piped grep
that keeps the relevant suite and summary lines while also matching test-file
paths with row numbers on failure. Preserve the test command's exit status with
`set -o pipefail`, for example:

```bash
set -o pipefail; yarn test-unit-client sharedItineraryRoute translations 2>&1 | grep -E 'sharedItineraryRoute|translations|Test Files|Tests |Duration|FAIL|Error|[^[:space:]]+\.(test|spec)\.[jt]sx?:[0-9]+'
```

## Session Expectations

When proposing edits, rely solely on:
- the existing code,
- the conversation context,
- and the instructions in this file.

Do not attempt to confirm correctness by executing commands.
Do not attempt to inspect or modify the environment through shell commands.

Ask me for any information you need instead of running tools yourself.

## Code conventions
- Do not use `PropTypes.object`
- Avoid redundant compatibility exports. Keep only the export form used by real consumers. Before retaining an alias, verify that a caller requires it; otherwise remove it and update callers.

## Code review
- When I ask you to do code review on changes, always first run `git --no-pager diff $(git merge-base HEAD v3)..HEAD` to see what changed. I may specify a different base branch or commit, but if not specified, use v3 as the base branch.
- Summarize changes in one sentence
- Don't comment on style issues that are automatically fixed by tooling, such as linting or formatting
- Give suggestions only for issues requiring code or configuration changes:
  - security vulnerabilities
  - performance bottlenecks
  - single purpose violations (functions, components, modules)
  - cognitive load
  - destructive changes in time-sensitive configuration, feature flags, or critical settings
  - missing or inadequate unit tests
  - splitting large changes into smaller PRs
  - accessibility issues WCAG 2.1 AA
  - type safety when passing any object with properties in arguments - the structure must be validated against the expected type

Make no mistakes.
