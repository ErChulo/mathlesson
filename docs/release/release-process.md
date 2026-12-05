# Release Process

T1 is the web build (`dist/`). T2 is the offline single file (ADR-0012).

## Before Tagging

1. The release pull request is merged into `main`. It sets the version in `package.json` and `package-lock.json` (`npm version <version> --no-git-tag-version`) and adds the `CHANGELOG.md` section.
2. CI is green on the `main` commit you will tag.
3. No release blocker is open.

## Tag

```bash
git switch main
git pull --ff-only
git tag -a v0.2.0-rc.1 -m "v0.2.0-rc.1"
git push origin v0.2.0-rc.1
```

## Build T2

From a clean checkout of the tag:

```bash
git switch --detach v0.2.0-rc.1
nvm use
npm ci
npm run build
```

`npm run build` typechecks and builds both targets. `npm run build:offline` builds T2 alone.

## Where The T2 File Is

`dist-offline/index.html`. It opens from `file://` and carries the third-party notices; T1 ships them as `dist/THIRD-PARTY-NOTICES.txt` ([ADR-0014](../architecture/adr/adr-0014-license-mit.md)). It is a local build output: it is not committed, and CI does not upload it.
