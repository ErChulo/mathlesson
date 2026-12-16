# ADR-0035: Narration From Another Website

Status: Accepted

Date: 2026-12-15

Decided by: repository owner ("all of the features on the original project being migrated"; the plan stated that the app will make a network request to the site).

## Context

v4.9.22 played a lesson's narration from any address. ADR-0015 allowed only `'self'` and `data:`.

## Decision

- `media-src` also allows `https:`, in both targets. No other directive changes. Plain `http:` stays blocked.
- The player uses `preload="none"` for an outside address, and names the site under the player. Nothing is sent until the learner presses Play.
- The CSP lint accepts `https:` in `media-src` and nowhere else.

## Consequences

- Pressing Play tells the site the learner's network address and the time. A lesson author chooses the site and the address.
- Sound and video written inside section content stays local: `sanitizeLesson` still removes outside resources.
- On another site, the narration needs a connection, also in the offline file.
