# Implementation state

Partial implementation, not ready for deployment. The Android application is unchanged.

The publisher uses Node.js with YAML, Ajv and markdown-it rather than Python. Run npm install, node --test tests/content.test.mjs, and node scripts/content.mjs --build. Generated dist output is ignored by Git.

Implemented code: collection/section/article schemas, recursive Markdown discovery, safe YAML parsing, duplicate identifiers, section hierarchy checks (maximum five levels), related/article link checks, asset reference checks, draft/schedule/expiry filtering, revision hashes and file checksums.

Ten source article bodies are preserved as drafts. Original section mapping, dates, attribution and separate release details still require migration. No assets or production published articles exist yet.

Remaining: manifest schema; complete metadata validation and bounds; validate asset signatures and pixel limits; prevent symlink asset escapes; filter asset payload to published articles; reject links to hidden articles; bounded Markdown depth; publishing tests and workflow; complete authoring templates/docs; all Android engine, renderer, UI and integration work. Do not deploy this intermediate state.

Initial npm install reported three vulnerabilities; audit and dependency correction required before release. Local Node runtime is in the temporary directory anomaly-node/node-v22.16.0-win-x64 because Node/npm is not on the IDE shell PATH.
