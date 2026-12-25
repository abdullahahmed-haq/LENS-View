# GitHub workflow

**Purpose and scope** · Define how agents branch, commit, push, merge, tag, and publish LENS through the GitHub repository.  
**Version and status** · 1.0 · Active.  
**Applicable standards** · Git, GitHub CLI (`gh`), Semantic Versioning, Chrome Manifest V3 packaging.  
**Related** · [AGENTS.md](../../AGENTS.md), [Contributing](../04-governance/CONTRIBUTING.md), [Changelog](../04-governance/CHANGELOG.md), [Definition of Done](../04-governance/DEFINITION-OF-DONE.md), [Setup and commands](SETUP-AND-COMMANDS.md), [Testing and verification](TESTING-AND-VERIFICATION.md).

## Repository

| Item | Value |
| --- | --- |
| GitHub repository | `abdullahahmed-haq/LENS-View` — <https://github.com/abdullahahmed-haq/LENS-View> |
| Origin URL | `https://github.com/abdullahahmed-haq/LENS-View.git` |
| Default branch | `main` |
| Local tracking | `main` tracks `origin/main` |
| GitHub CLI | `gh`, authenticated as the account that owns the repository; check with `gh auth status` |
| Release asset | `release/lens-<version>.zip`, built by `npm run package`; never committed because `release/` is ignored |

Non-negotiable rules:

- Never push feature or fix work directly to `main`. Push a topic branch and stop there.
- Never merge a topic branch into `main` until the repository owner explicitly confirms the change has been reviewed, has no problems, and is approved for merging.
- Never create a tag or GitHub Release until the clean change is merged into `main` and the owner has explicitly approved releasing a new version.
- Never force-push `main`, published tags, or another contributor's topic branch.
- Never commit generated or local-only paths (`dist/`, `playground/`, `release/`, `test-results/`, `.playwright-cli/`, `node_modules/`, `.DS_Store`), credentials, or tokens.
- Report verification exactly as run. If Chromium tests or manual browser checks were not run, state that they are pending.

## Change flow

### 1. Start from an up-to-date `main`

```sh
git switch main
git pull --ff-only origin main
git switch -c <prefix>/<short-slug>
```

Use a short branch prefix and kebab-case slug: `feature/`, `fix/`, `docs/`, `refactor/`, `test/`, or `chore/` (for example, `feature/speed-presets` or `fix/arabic-tooltip-wrap`). Keep one coherent change per branch.

### 2. Implement and document the change

Follow [AGENTS.md](../../AGENTS.md) and the relevant specifications before editing. Keep the change focused, ship English and Arabic together for user-facing copy, and update affected documentation in the same branch.

Every pushed branch must leave a change note that someone can trace later:

- **Commit messages:** use a conventional prefix and scope (`feat(controls): ...`, `fix(viewer): ...`, `docs: ...`). The body records exactly what changed, why, and what was verified.
- **Changelog:** add paired English and Arabic bullets for every user-visible behavior change under `## Unreleased` in [the changelog](../04-governance/CHANGELOG.md). Do not move them into a version section before release approval.
- **Decision log and specifications:** record rationale in the [Decision Log](../04-governance/DECISION-LOG.md) and update specifications when behavior, tokens, components, permissions, payload budgets, or verification rules change.
- **Handoff note:** in the final response (and in an optional draft PR description), list the branch, commit SHA(s), files or behavior changed, checks run, pending checks, and the explicit request for owner review.

Commit body template and change-note example:

```text
<type>(<scope>): <imperative summary>

What changed:
- Exact behavior, files, or copy changed.

Why:
- User-visible reason or defect being fixed.

Verification:
- `npm run check` — passed
- `npm test` — not run (reason)
```

### 3. Verify locally

Run the checks that the change requires before committing:

```sh
npm run check
npx playwright install chromium   # once per machine when browser tests are needed
npm test
```

- `npm run check` is required for every change.
- Run `npm test` for runtime, viewer, extension, localization, playground, or YouTube-trigger changes when Playwright Chromium is available.
- For release-bound work, complete the manual browser, keyboard, Arabic/English, forced-colors, reduced-motion, real YouTube, and touch checks described in [Testing and verification](TESTING-AND-VERIFICATION.md) where the environment allows, and record what remains pending in [Browser Compatibility](../03-engineering/BROWSER-COMPATIBILITY.md).
- Review `git status --short`, `git diff --check`, and `git diff --cached --stat`. Stage only intended source and documentation files.

### 4. Push the topic branch only

```sh
git add <changed files>
git commit -m "<type>(<scope>): <summary>" -m "<what changed, why, verification>"
git push -u origin <branch>
```

Stop after pushing the branch. Do not merge into `main`, tag a version, or publish a Release. Report the branch, commit SHA(s), change note, and verification results to the owner, and ask for review. A draft PR may be opened for visibility if useful, but it must not be marked ready or merged without approval.

### 5. Merge after explicit owner approval

Wait for an explicit message from the owner confirming the change has no problems and should be merged. Never treat your own passing checks or silence as approval.

After approval, bring the branch up to date, verify it again, then merge into `main`:

```sh
git switch <branch>
git merge main
npm run check
git switch main
git pull --ff-only origin main
git merge --no-ff <branch> -m "Merge <branch>: <summary>"
npm run check
git push origin main
```

If `main` changed while the branch was under review, resolve conflicts on the topic branch, rerun checks (including `npm test` when available), push the updated branch, and request review again if behavior changed. After merging, optionally delete the merged topic branch locally and on `origin`.

## Release flow

Publish a Release only when all of these conditions are true:

1. The complete feature or fix is merged into `main` with no known problems.
2. The owner has explicitly approved the release and the target version.
3. Required verification for the release scope has passed, or remaining manual checks are explicitly acknowledged by the owner.

### 1. Prepare the version

Choose the next Semantic Versioning version (`MAJOR.MINOR.PATCH`) and update the version in all of these places:

- `public/manifest.json` — `"version"`.
- `package.json` and `package-lock.json` — run `npm version <version> --no-git-tag-version` to update the package metadata without creating a tag.
- Any documentation that names the current version (`AGENTS.md`, `docs/05-development/PROJECT-MAP.md`, and release-facing notes).

Keep `## Unreleased` at the top of [the changelog](../04-governance/CHANGELOG.md), and move the release's bilingual entries under a new heading:

```md
## <version> · YYYY-MM-DD

- English bullet.
- البند العربي.
```

### 2. Verify and package

```sh
npm run check
npm test          # when Chromium is available
npm run package
```

Confirm `npm run package` prints `release/lens-<version>.zip`, and inspect the archive contents with `unzip -l release/lens-<version>.zip`. The ZIP must contain `manifest.json` at its root and must include the built extension files. Never commit the ZIP or `dist/`.

### 3. Commit the version bump, tag, and push

```sh
git add public/manifest.json package.json package-lock.json docs/04-governance/CHANGELOG.md
git commit -m "chore(release): v<version>"
git push origin main
git tag -a v<version> -m "LENS v<version>"
git push origin v<version>
```

The annotated tag must point at the release commit on `main`. Do not move or reuse a published tag.

### 4. Write bilingual release notes

Prepare the release notes in a temporary file outside the repository. Include a short English and Arabic summary, download instructions for `lens-<version>.zip`, and the Chrome installation steps from [README.md](../../README.md). Release-facing copy must be published in both English and Arabic.

```md
## LENS v<version>

English summary of the user-visible changes.

ملخص عربي للتغييرات الظاهرة للمستخدم.

### Install / التثبيت

1. Download `lens-<version>.zip` and extract it.
   نزّل ملف `lens-<version>.zip` وفكّ ضغطه.
2. Open `chrome://extensions`, enable Developer mode, choose Load unpacked, and select the extracted folder containing `manifest.json`.
   افتح `chrome://extensions`، فعّل وضع المطوّر، اختر تحميل إضافة غير مضغوطة، ثم حدّد المجلد المستخرج الذي يحتوي على `manifest.json`.
```

### 5. Publish the GitHub Release

Use the GitHub CLI from the repository root, attaching the exact ZIP built by `npm run package`:

```sh
gh release create v<version> release/lens-<version>.zip \
  --repo abdullahahmed-haq/LENS-View \
  --title "LENS v<version>" \
  --notes-file <temp-notes-file> \
  --verify-tag \
  --latest
```

The Release asset must be named `lens-<version>.zip`. GitHub generates source archives automatically; do not attach `dist/` or any local artifact.

### 6. Verify the Release

```sh
gh release view v<version> --repo abdullahahmed-haq/LENS-View \
  --json tagName,name,isDraft,isPrerelease,url,assets \
  --jq '{tagName,name,isDraft,isPrerelease,url,assets:[.assets[]|{name,size,state}]}'

gh api repos/abdullahahmed-haq/LENS-View/releases/latest \
  --jq '{tag: .tag_name, url: .html_url, asset: .assets[0].browser_download_url}'
```

Confirm the Release is published (not draft), the tag matches `v<version>`, and the ZIP asset is uploaded. Report the Release URL and future download link to the owner: `https://github.com/abdullahahmed-haq/LENS-View/releases/download/v<version>/lens-<version>.zip`.

If a release is wrong, do not delete or overwrite a published tag or asset without explicit owner approval. Fix forward through the normal branch, approval, and release flow with a new version.

## Quick reference

| Goal | Command |
| --- | --- |
| Sync `main` | `git switch main && git pull --ff-only origin main` |
| Create topic branch | `git switch -c <prefix>/<slug>` |
| Check types, docs, tokens, manifest, locales | `npm run check` |
| Run browser and domain tests | `npm test` |
| Push branch for review only | `git push -u origin <branch>` |
| Merge after owner approval | `git switch main && git merge --no-ff <branch> -m "Merge <branch>: <summary>" && git push origin main` |
| Build release ZIP | `npm run package` |
| Publish Release | `gh release create v<version> release/lens-<version>.zip --repo abdullahahmed-haq/LENS-View --title "LENS v<version>" --notes-file <notes-file> --verify-tag --latest` |
| List Releases | `gh release list --repo abdullahahmed-haq/LENS-View` |

## Handoff note template

```text
Branch: <prefix>/<slug> (pushed to origin, not merged)
Commits: <sha> <subject>
What changed: <exact behavior, files, copy>
Why: <reason or defect>
Verification: <commands run and results>
Pending checks: <Chromium/manual checks not run>
Release: not created (waiting for owner review and approval)
```
