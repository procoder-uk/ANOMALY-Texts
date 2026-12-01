# Publishing ANØMALY content

Pushes to main run tests, validation and manifest generation before Pages deployment. Pull requests validate without deployment. An hourly scheduled run publishes newly scheduled articles and removes expired articles (GitHub may delay scheduled runs).

Repository owner setup: open Settings → Pages → Build and deployment → Source → GitHub Actions. In Settings → Environments → github-pages, allow deployments from main. Run Actions → Publish content → Run workflow. A successful deployment must serve https://procoder-uk.github.io/ANOMALY-Texts/manifest.json and every referenced file.

No tokens belong in this repository. Deployment uses the workflow's narrowly scoped GitHub token and OIDC. Actions are pinned to full commit hashes. Update action pins and the npm lockfile through reviewed pull requests and rerun tests.

Edit Markdown in GitHub and commit to a branch. Open a pull request; fix any validation errors before merging. To roll back, revert the content commit through a new pull request; do not rewrite history. Invalid builds never reach deployment.

Local validation: npm ci --ignore-scripts; npm test; npm run validate; npm run build. dist is generated and must not be committed.

Current limitations: hourly scheduling is not exact-time delivery; existing Android clients also filter publication/expiry. Pages configuration and actual deployment still require verification.
