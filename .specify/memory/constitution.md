<!--
Sync Impact Report
==================
Version change: 1.0.0 → 1.1.0
Bump rationale: MINOR. Materially expanded guidance (tooling is now normative:
pnpm, Vitest, ESLint, Prettier) and one principle added (No Overengineering).
No principle was removed; the substance of the old principle V survives in
principles III and VI.

Modified principles (old → new):
  - I. Simplicity Over Completeness (NON-NEGOTIABLE) → I. Simplicity First
    (NON-NEGOTIABLE)
  - II. Markdown Is the Source of Truth → II. Markdown Is the Only Source of
    Truth
  - III. Clear, Predictable Terminal Experience → IV. Clear and Predictable
    Terminal Experience
  - IV. Testability and Testing Discipline → V. Core Logic Must Be Testable and
    Tested
  - V. Maintainable TypeScript, Minimal Dependencies → split into
    III. Maintainability Through Small, Single-Purpose Modules and
    VI. No Overengineering

Added sections: none (Technical Constraints and Development Workflow & Quality
Gates already existed and were revised in place)

Added principles: VI. No Overengineering

Removed sections: none

Follow-up TODOs: none

Dependent templates (plan, spec, tasks) read this file at runtime and were not
modified by this amendment.
-->

# Study Cards CLI Constitution

## Core Principles

### I. Simplicity First (NON-NEGOTIABLE)

Every change MUST choose the simplest solution that works. The project MUST NOT
add abstractions, configuration options, extension points, or dependencies in
anticipation of future requirements (YAGNI). A new module, layer, command, or
dependency MUST be justified by a concrete user need stated in the active spec;
otherwise it MUST be rejected or deferred. When two designs solve the same
problem, the one with fewer moving parts wins.

Rationale: a flashcard CLI is a small tool. Minimal surface area is what keeps it
readable, testable, and cheap to maintain.

### II. Markdown Is the Only Source of Truth

Decks and cards MUST be stored exclusively as plain Markdown files on the user's
filesystem. The application MUST NOT introduce a database, a proprietary or
binary format, or a remote service as a storage layer. Files MUST remain valid,
human-readable text that any editor can open, and the tool MUST NOT discard,
reorder, or rewrite user content beyond normalizations it explicitly documents.
The card syntax MUST be minimal and documented; richer metadata (tags,
scheduling state, deck settings) is OPTIONAL and MUST degrade gracefully when
absent. All file I/O MUST use UTF-8 and MUST tolerate both LF and CRLF line
endings.

Rationale: users own their notes. Plain Markdown keeps decks portable, diffable,
and recoverable, and removes an entire class of storage bugs.

### III. Maintainability Through Small, Single-Purpose Modules

The codebase MUST be TypeScript with `strict` mode enabled. Use of `any` MUST be
avoided and, when unavoidable, MUST be narrowed at the boundary and accompanied
by a comment explaining why. Each file MUST have a single responsibility, a clear
name that states it, and an explicit public surface. Modules MUST NOT reach into
another module's internals. Runtime dependencies MUST be kept to a minimum and
each one MUST be justified by capability that Node.js built-ins cannot reasonably
provide. Formatting and linting MUST be enforced by tooling, not by review
comments. The tool MUST run on Windows, macOS, and Linux, and path handling MUST
use `node:path` rather than string concatenation.

Rationale: small, well-named modules are what make a codebase approachable after
a break from it, and strong types catch the mistakes tests miss.

### IV. Clear and Predictable Terminal Experience

Commands MUST be predictable: the same flags and verbs mean the same thing
everywhere. Every command MUST provide `--help` output with a description,
arguments, and at least one usage example. Messages MUST be written for the person
using the tool, not for the developer who wrote it. Errors MUST be actionable:
they MUST state what failed, why, and what the user can do next. Successful,
human-readable output MUST go to stdout; errors, warnings, and diagnostics MUST
go to stderr. The process MUST exit with a non-zero status code on failure. Any
interactive prompt MUST have an equivalent non-interactive flag or argument so the
tool remains scriptable. Output MUST be fully understandable without color; color
is additive and MUST respect `NO_COLOR` and non-TTY environments. A command MUST
NOT leave the terminal in a broken state (raw mode, hidden cursor, alternate
screen) on any exit path, including errors and interrupts.

Rationale: a CLI is only as good as its feedback. Predictable behavior and useful
errors are the difference between a tool people keep and a tool people abandon.

### V. Core Logic Must Be Testable and Tested

Core logic (parsing, card selection, session flow, scheduling) MUST be separated
from I/O (filesystem, terminal, process) so it can be exercised without a real TTY
or a real user directory. Every piece of core logic MUST have tests. Every
behavior change MUST ship with tests: unit tests for pure logic, and command-level
integration tests that run against temporary directories. Tests MUST be
deterministic and MUST NOT depend on the network, wall-clock time, or
machine-specific paths. Bug fixes MUST include a regression test that fails before
the fix. The full suite SHOULD run in under 60 seconds on a developer machine.

Rationale: the main risk of this tool is silently corrupting a user's decks. Fast,
isolated tests are the only practical safety net for that.

### VI. No Overengineering

Features that were not requested MUST NOT be added. Abstractions MUST NOT be
introduced until the same problem is solved in more than one place, and then only
to the smallest degree that removes the duplication. Dependencies MUST NOT be
added without a real, present need. Dead code MUST be deleted, never commented out
or kept "just in case". Comments MUST explain non-obvious intent or constraints;
comments that restate what the code already says MUST be removed. Speculative
flags, settings, and hooks MUST NOT be implemented.

Rationale: every unused option and abstraction is code that still has to be read,
tested, and maintained. Refusing to build it is cheaper than deleting it later.

## Technical Constraints

- Runtime: a current Node.js LTS release. The supported minimum version MUST be
  declared in `package.json` (`engines`) and documented in the README.
- Language: TypeScript in `strict` mode, compiled for distribution. The published
  artifact MUST run without a separate build step on the user's machine.
- Package manager: pnpm ONLY. The repository MUST NOT contain `package-lock.json`
  or `yarn.lock`; `pnpm-lock.yaml` MUST be committed. All documented and CI
  commands MUST use pnpm (`pnpm install`, `pnpm test`, `pnpm lint`). The
  `packageManager` field in `package.json` MUST pin the pnpm version.
- Testing: Vitest ONLY. No other test runner (Jest, Mocha, node:test) may be
  introduced without amending this constitution.
- Linting and formatting: ESLint and Prettier MUST be configured, and their
  configurations MUST be committed. Both MUST run in CI, and a lint or format
  failure MUST fail the build.
- Distribution: the tool is published to npm and runnable via `npx`, built and
  published with pnpm. At least one invocation path MUST be documented.
- The tool MUST work fully offline. No telemetry, analytics, or network calls that
  transmit user content are permitted.
- Configuration MUST come from CLI flags first and an optional project-local
  config file second. Environment variables are reserved for cross-cutting
  standards (`NO_COLOR`, `EDITOR`, `XDG_*`) and MUST NOT be the only way to set a
  behavior.
- User data MUST stay on the user's machine. The tool MUST NOT create files
  outside the deck location and the OS temp directory without explicit user
  action.

## Development Workflow & Quality Gates

- Every non-trivial change MUST be preceded by a spec and plan that state the user
  need and the smallest viable scope. Plans MUST record any added dependency or
  complexity and its justification in the plan's Complexity Tracking section.
- Pull requests MUST be small enough to review in one sitting. CI MUST run
  `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, and
  `pnpm test`, and all of them MUST pass before merge.
- A change is done only when: core logic is covered by tests, `--help` text
  reflects any new flags, lint and format are clean, and user-facing changes are
  noted in the changelog.
- Reviewers MUST reject unused code, speculative options, and dependencies without
  a recorded justification.
- The CLI follows semantic versioning. Breaking changes to commands, flags, or the
  on-disk card format MUST be called out in the changelog with a migration note.

## Governance

This constitution supersedes all other development practices for this project.
When guidance conflicts, the constitution wins.

Amendments MUST be proposed as a pull request that modifies this file and
includes: the motivation, the affected principles or sections, the migration
impact on existing decks and commands, and the version bump. Changing the package
manager, the test runner, or the storage format counts as a constitutional
amendment. An amendment is adopted once it is approved by a project maintainer and
merged.

Versioning policy for this document:

- MAJOR: removal or backward-incompatible redefinition of a principle or
  governance rule.
- MINOR: a new principle or section, or materially expanded guidance.
- PATCH: clarifications, wording fixes, and other non-semantic refinements.

Compliance is reviewed in every plan and every pull request. Any deviation from a
principle MUST be either removed or explicitly justified and approved; silent
deviation is not permitted. The constitution SHOULD be re-read at the start of
each feature and revisited at least once per quarter.

**Version**: 1.1.0 | **Ratified**: 2026-11-30 | **Last Amended**: 2026-11-30
