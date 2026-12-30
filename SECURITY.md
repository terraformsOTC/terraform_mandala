# Security Policy

## Scope

This policy covers the Terraform Mandalas web application (`https://www.terraformmandala.xyz`), its API routes, client-side transaction construction (`src/lib/commit.js`), and the seal encoder/decoder (`src/lib/seal.js`).

The application constructs transactions only for four audited Terraforms write paths (`commitDreamToCanvas`, `setTokenURIAddress`, `enterDream`, and `setAttunement`) and never requests ETH transfers or token approvals.

## Reporting a Vulnerability or Bug

To report a security issue privately, email **terraformsotc@protonmail.com** with:

- The affected URL, route, or file
- Steps to reproduce the issue
- Your assessment of the impact

Please allow reasonable time to investigate and deploy a fix before disclosing a security issue publicly.

For non-sensitive bugs, you can email the same address or open an issue on GitHub.
