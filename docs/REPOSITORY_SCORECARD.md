# DPN Repository Certification Scorecard

**Repository:** DPN Executive Control System  
**Certification baseline:** DPN GitHub Governance v3  
**Reviewed:** 2026-09-01

## Engineering controls

| Control | Status |
| --- | --- |
| DPN repository governance standard | PASS |
| Cross-platform continuous integration | PASS |
| Runtime assurance | PASS |
| Security regression testing | PASS |
| Supply-chain workflow | PASS |
| Dependency automation / Dependabot | PASS |
| Release automation | PASS |
| Least-privilege workflow baseline | PASS |
| Immutable SHA-pinned core Actions | PASS |
| Branch/ruleset enforcement | MANUAL VERIFICATION REQUIRED |
| GitHub code scanning / CodeQL entitlement | MANUAL VERIFICATION REQUIRED |
| GitHub secret scanning / push protection | MANUAL VERIFICATION REQUIRED |

## Outstanding governance actions

Verify protected `main`, required status checks, force-push/deletion protection, secret scanning/push protection, and CodeQL/default setup where supported. Continue moving repair/maintenance utilities under organized tooling folders only after validating callers and documentation references.
