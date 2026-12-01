# Publishing ANØMALY content

Pushes to `main` run tests, validation and manifest generation before Pages deployment. Pull requests validate without deployment. An hourly scheduled run publishes newly scheduled articles and removes expired ones (GitHub may delay scheduled runs).

Production manifest: https://procoder-uk.github.io/ANOMALY-Texts/manifest.json

To write or edit articles, see [AUTHORING.md](AUTHORING.md).

## Workflow

1. Edit Markdown on a branch.
2. Run `npm ci --ignore-scripts`, `npm test`, `npm run validate` and `npm run build`. `dist` is generated and must not be committed.
3. Open a pull request and fix any validation errors before merging.
4. After merging, check that **Actions → Publish content** succeeded and that the production manifest reports your commit in `source_commit`.

An invalid build never reaches deployment: the previously deployed revision stays online.

## Roll back

Revert the content commit through a new pull request; do not rewrite history. The rebuilt manifest has a newer `generated_at`, so devices accept it. The application refuses a manifest older than the one it has saved, so do not restore old build output by hand.

## How the application protects readers

A device activates a revision only after the manifest passes validation and every referenced file matches its size and SHA-256 checksum (images must also carry a matching file signature). Otherwise it keeps the last good revision. A revision identifier may never be reused with different files.

## Update the packaged offline fallback

The application ships a copy of the content for first use without a network. After content changes that should ship with a release, from this repository run:

```
npm run bundle -- <application-checkout>/app/src/main/assets/content
```

Commit the content first so that `source_commit` identifies it, then run the application's unit tests and commit the regenerated assets there.

## Repository settings

Settings → Pages → Build and deployment → Source → **GitHub Actions**. Under Settings → Environments → `github-pages`, allow deployments from `main`.

No tokens belong in this repository. Deployment uses the workflow's narrowly scoped GitHub token and OIDC. Actions are pinned to full commit hashes. Update action pins and the npm lockfile through reviewed pull requests and rerun tests.

## Limitations

- Hourly scheduling is not exact-time delivery; the application also applies publication and expiry times to saved content.
- Devices refresh when the application is used and, if "Auto-refresh online" is on, about every six hours in the background, subject to Android's scheduling.
