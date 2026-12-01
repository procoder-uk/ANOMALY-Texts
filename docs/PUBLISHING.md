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

## Troubleshooting

| Symptom | Likely cause and action |
|---|---|
| `missing YAML front matter` | The file must start with `---`, the fields, then another `---`. |
| `data must NOT have additional properties` | A misspelt field. Compare with [AUTHORING.md](AUTHORING.md). |
| `data/published_at must match format "date-time"` | Quote the time and include the zone, such as `"2026-12-01T09:00:00Z"`. |
| `unknown section` / `missing parent` | The `section`, `parent` or `collection` value does not match a declared identifier. |
| `duplicate id` | Two articles or sections share an identifier. Give the newer one its own. |
| `missing article` / `links to draft article` | Fix the identifier, or publish the target first. |
| `missing heading anchor` | The anchor is the heading in lower case, punctuation removed, spaces as hyphens. |
| `missing asset` / `not a supported image` | Check the path under `assets/`, letter case, and that the extension matches the file. |
| `unknown block marker`, `needs …` | See Extended blocks in the authoring guide. |
| `no published articles; refusing to publish an empty revision` | Every article is draft, scheduled or expired. |
| The workflow succeeded but the site is unchanged | Pages can take a few minutes. Compare `source_commit` in the production manifest with your commit. |
| A device still shows old content | Tap **Refresh**. "Saved content is newer than the server copy" means the device holds a later build; the next publication resolves it. "Update rejected" means a downloaded file failed verification: rerun the workflow. |
| The workflow failed | Open **Actions**, read the first failing step, and run the same command locally. Nothing is deployed until every step passes. |
