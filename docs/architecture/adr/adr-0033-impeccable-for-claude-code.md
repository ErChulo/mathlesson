# ADR-0033: Impeccable for Claude Code leads the visual redesign

> Amends [ADR-0007](adr-0007-local-skills-provenance.md).

Status: Accepted

Date: 2026-12-14

## Context

The interface is to be redesigned. The owner chose the Impeccable skill to lead the work and installed it for Claude Code. ADR-0007 keeps project skills under `.agents/skills/`, which holds an older copy of the same skill for OpenCode. Claude Code reads skills from `.claude/skills/`.

## Decision

Keep the Claude Code install at `.claude/skills/impeccable`, with its agents in `.claude/agents/impeccable-*.md`, under version control. Record its version and risks in `docs/tooling/skills-manifest.md`. Leave the `.agents/skills/` copy and `skills-lock.json` as they are: the lock file describes the `.agents/skills/` set, and `tools/analysis/verify-phase-0.mjs` checks the two against each other.

`PRODUCT.md` at the root records who the app is for and what a design must avoid. The skill reads it.

`.claude/settings.local.json`, which wires the skill's hooks into a session, stays on the owner's machine.

## Consequences

The design tooling is reviewable. The repository grows by about 2.4 MB, and no app code or bundle changes.

The skill's launcher downloads a native engine from its GitHub releases on first use and refuses one whose SHA-256 is not listed in `scripts/engine-checksums.txt`.
