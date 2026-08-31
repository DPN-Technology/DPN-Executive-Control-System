# DPN Executive Control System Roadmap

This roadmap describes the current engineering direction. It is intentionally outcome-based and does not promise fixed delivery dates.

| Horizon | Direction |
| --- | --- |
| **Now** | Continue v18 stability work around live agents, alert deduplication, navigation, command cancellation, and event-feed correctness. |
| **Next** | Strengthen agent identity, deployment diagnostics, permission boundaries, integration health, encrypted document workflows, and recovery testing. |
| **Later** | Expand fleet-wide observability, policy-based control, resilient management-network deployment, and cross-system operational correlation. |

## Engineering Priorities

- Preserve working behavior while modernizing architecture.
- Add regression coverage before removing compatibility code.
- Keep secrets, live operational data, generated databases, and private keys out of Git.
- Prefer recoverable, observable workflows over silent failure.
- Document production prerequisites separately from development/demo defaults.

## Release Discipline

Each significant release should update:
1. Version metadata.
2. Main README status/version badges.
3. Changelog/release notes.
4. Regression or smoke tests for the changed subsystem.
5. Security/deployment notes when operational behavior changes.
