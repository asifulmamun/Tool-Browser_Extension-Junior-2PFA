# Security policy

Junior 2FA Pass Local Vault stores two-factor secrets, so security reports get priority.

## Reporting a vulnerability
- Do not open a public issue.
- Use GitHub's private vulnerability reporting ("Security" tab → "Report a vulnerability") on this repository.
- Include the browser and version, steps to reproduce, and the impact.

You should get a first answer within 7 days. Fixes are released as a new version in every store.

## Scope
In scope: the extension code in `src/`, the build scripts and the data formats.
Out of scope: secrets a user chose to publish (for example a public Google Sheet), and issues in browsers themselves.

## Design notes
See the security section of [docs/project-analysis.md](docs/project-analysis.md).
