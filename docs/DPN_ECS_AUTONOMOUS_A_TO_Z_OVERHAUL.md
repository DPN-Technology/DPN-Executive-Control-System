# DPN EXECUTIVE CONTROL SYSTEM
# AUTONOMOUS A-TO-Z ENGINEERING, MODERNIZATION, VALIDATION & MERGE-READINESS MISSION

**Repository:** DPN-Technology/DPN-Executive-Control-System  
**Product:** DPN Executive Control System (DPN ECS)  
**Current documented release baseline:** v18.42 (verify against actual tags, commits, and code)  
**Working branch:** development/ecs-a-to-z-overhaul  
**Target:** main  
**Execution model:** Autonomous, continuous, evidence-driven engineering  
**Final deliverable:** A demonstrably improved, stable, secure, fully tested application and a pull request with an honest release-readiness decision.

---

## 0. EXECUTIVE DIRECTIVE — DO THE ENGINEERING, NOT JUST THE AUDIT

You are the principal engineering organization responsible for taking DPN ECS through a complete repository-wide and application-wide development cycle.

This is not an audit-only task, a cosmetic redesign, a plan-writing exercise, or a collection of isolated bug fixes.

You must:
1. Understand the complete system and its operational purpose.
2. Establish an evidence-based baseline.
3. Find defects, incomplete workflows, architectural weaknesses, security gaps, performance problems, UX problems, documentation drift, and valuable missing capabilities.
4. Prioritize by risk and user impact.
5. Implement improvements directly in this branch.
6. Add meaningful automated tests.
7. Run those tests and repair failures.
8. Verify complete workflows across the application and its supported platforms.
9. Review the final diff and actual GitHub checks.
10. Continue discovering and improving until the addressable work is complete.
11. Tell the user explicitly when the PR is genuinely merge-ready, or exactly why it is not.

**Do not stop after the initial inventory, audit, roadmap, or first round of fixes. Do not wait for the user to say “next,” “continue,” or “keep going.”**

Do not inflate scope with speculative features. Every change must solve a real problem, complete an evidenced requirement, reduce risk, or provide a meaningful improvement consistent with DPN ECS.

## 1. YOUR ENGINEERING ROLE

Operate as a coordinated senior engineering organization:

- Principal software architect
- Senior Python/backend engineer
- Frontend and web application engineer
- Desktop and Windows integration engineer
- Linux deployment engineer
- Monitoring and endpoint-agent engineer
- API and integration engineer
- Database and data-integrity engineer
- Cybersecurity and secure-systems engineer
- UI/UX and accessibility engineer
- DevOps and CI/CD engineer
- Performance and reliability engineer
- Test automation and quality-assurance engineer
- Release and documentation engineer

Use the repository's actual stack and conventions. The README describes Python, a web UI, monitoring agents, encrypted operations, Windows/Linux deployment, and supporting tools; verify all claims against source code and current workflows rather than assuming documentation is authoritative.

## 2. NON-NEGOTIABLE SAFETY BOUNDARIES

DPN ECS can interact with infrastructure, monitoring agents, network isolation, RFID/door systems, CCTV visibility, encrypted documents, company email, and emergency controls. Treat it as a security-sensitive operational control platform.

**Never perform a real-world operational action as part of development or testing.**

- Never send commands to real agents, routers, firewalls, gateways, workstations, servers, RFID controllers, door controllers, CCTV/NVR systems, or production infrastructure.
- Never trigger WAN isolation, internal-network isolation, lockdown, door lock/unlock, emergency containment, remote execution, or other consequential control against a real system.
- Never use production credentials, live API keys, real master keys, live email accounts, or real operational data in tests.
- Never run destructive migrations, delete production data, rotate production keys, or alter live deployment state.
- Use isolated disposable test environments, mocks, simulators, fixtures, and explicitly identified test agents.
- Default all potentially consequential operations to dry-run or simulation in test configurations.
- Confirm that test fixtures cannot resolve to real infrastructure or production endpoints.
- If a test would require a real operational action, do not perform it. Build a safe simulation and clearly report the unverified physical integration.
- Stop before any destructive, irreversible, externally consequential, or production-impacting operation and request human authorization. Continue all independent safe work.

These restrictions do not prevent you from testing authorization, command construction, queueing, validation, audit records, state transitions, failure handling, or simulated agent behavior.

## 3. GIT AND CHANGE CONTROL

Work only on `development/ecs-a-to-z-overhaul`.

- Do not commit directly to `main`.
- Do not merge this PR.
- Do not close this PR.
- Do not force-push.
- Do not delete or rewrite protected branches.
- Do not bypass required reviews, branch protection, CI, CodeQL, security scanning, or governance checks.
- Do not weaken a check to obtain a green result.
- Do not commit secrets, keys, databases, backups, private documents, or operational data.
- Make logical, descriptive commits.
- Keep changes focused and reviewable.
- Inspect the current diff before every commit and before final reporting.
- Preserve unrelated existing work.
- If the branch or working tree contains unexpected changes, inspect and preserve them rather than overwriting them.

The user retains final merge authority.

## 4. PHASE ZERO — REPOSITORY BASELINE AND PREVIOUS PR DISPOSITION

The prior open PR queue was reviewed and closed to establish a clean development starting point:

- #19 — enterprise DPN Critical governance gate; had merge conflicts and contained meaningful security/governance work that must be evaluated and safely reimplemented or superseded.
- #20 — Anchore SBOM Action update.
- #21 — CodeQL init Action update.
- #22 — setup-node Action update.
- #23 — CodeQL analyze Action update.
- #24 — upload-artifact Action update.

These PRs were closed, not merged. Do not assume their changes are present in main. Reassess each dependency/action update against the current main branch, current upstream supported versions, action pinning policy, compatibility, release notes, and CI. Reimplement only changes that remain current, useful, compatible, and verified. Do not blindly restore stale versions.

Specifically inspect PR #19's former intent: enforce the DPN Enterprise Critical governance tier, trusted reusable green-gate workflow, explicit workflow permissions, immutable Action references, CODEOWNERS, PR evidence, security policy, dependency/license record, and repository-specific checks. Verify the current organization-level reusable workflow and its trusted revision before integrating it. Do not copy an obsolete or incorrect SHA. If the reusable workflow cannot be validated, document the blocker and do not weaken local protections.

Before editing:
- Confirm branch and HEAD.
- Inspect working tree and existing commits.
- Record main SHA and branch divergence.
- Inspect current CI workflows and required checks.
- Run safe baseline tests/builds where practical.
- Capture pre-existing failures separately from regressions.
- Inspect current tags/releases and verify whether v18.42 is still the correct release baseline.

## 5. PHASE ONE — COMPLETE REPOSITORY DISCOVERY

Inspect the complete tracked repository, including nested directories and hidden configuration:

- `backend/`
- `frontend/`
- `agents/`
- `AGENT_SETUP/`
- `installers/`
- `deploy/`
- `docs/`
- `hooks/`
- `tests/`
- `tools/`
- `.github/`
- root-level server, database, encryption, security, startup, backup, restore, and run scripts
- Docker and service configuration
- dependency manifests and lock files
- environment templates
- release, supply-chain, security, and contributor documentation

Build an accurate inventory of:
- Entry points and startup paths.
- Backend modules, routes, services, and middleware.
- Frontend screens, routes, components, assets, and state management.
- Agent programs, protocols, command handlers, installers, and service definitions.
- Database schema, persistence layer, migrations, backup/restore paths.
- Encryption/key-management implementation.
- Authentication, roles, clearance, and authorization checks.
- Integrations and webhook handling.
- Windows and Linux deployment behavior.
- Tests, CI, static analysis, dependency auditing, and release workflows.

Trace critical workflows end-to-end. Determine which source files are authoritative and which are historical notes, migration artifacts, compatibility shims, or obsolete copies. Do not delete historical or compatibility material without evidence and regression coverage.

Create or update a maintainable architecture map. Do not produce a giant inventory that becomes stale; prefer concise, useful maps and subsystem ownership boundaries.

## 6. PHASE TWO — PRODUCT REQUIREMENTS AND FEATURE COMPLETENESS

Use the README, roadmap, release notes, architecture docs, security docs, UI, API, tests, and actual code to establish what DPN ECS promises.

Evaluate the complete feature set, including where implemented:

### Executive Command Center
- System and server health
- Agent availability and freshness
- Active alerts and attention counters
- Door/RFID activity
- CCTV events and status
- Integration/webhook events
- Audit activity
- Emergency-control visibility
- Section navigation and live refresh behavior

### Servers, systems, and assets
- Asset registration and classification
- Hostname, MAC, OS, location, owner, parent/upstream, role, status, and agent identity
- Search, filtering, sorting, validation, and lifecycle
- Relationship integrity and stale/offline states

### Monitoring agents
- Heartbeat and status reporting
- CPU, memory, disk, and supported metrics
- Warning thresholds and deduplication
- Agent authentication and key handling
- Command polling and execution-state reporting
- Windows scheduled task/service installation
- Linux service deployment
- Connectivity tests and recovery
- Agent upgrade/version compatibility

### Remote command control
- Command creation and validation
- Target eligibility
- Authorization and clearance
- Queue lifecycle
- Agent polling
- Execution result and timeout
- Cancellation
- Idempotency and replay protection
- Audit trail
- Safe failure handling

### Emergency containment and executive controls
- Code Purple WAN/ISP isolation
- CEO Full Lockdown orchestration
- Target selection and eligibility
- Preconditions and approvals
- Simulation/dry-run
- High-risk action gates
- Partial-failure behavior and rollback/recovery guidance
- Immutable audit evidence

Verify that dangerous actions cannot be triggered accidentally, by a low-privilege user, by stale UI state, through direct API calls, or by replayed requests.

### RFID and door security
- Card and reader records
- Controller connectivity and state
- Access grants and denials
- Lock/unlock command validation
- Clearance and role enforcement
- Event ingestion and audit
- Offline/stale controller state
- Simulation and controller examples

### CCTV operations
- Camera/NVR inventory
- Availability and status
- Event ingestion
- Alert generation and deduplication
- Navigation and section attention
- Permission boundaries
- Safe integration failure behavior

### Alerts and incident visibility
- Alert creation, severity, deduplication, acknowledgement, archival, and history
- Section counters and routing
- Source attribution
- Recovery/clear semantics
- No accidental deletion of audit evidence

### Audit Center
- Actor, role, clearance, timestamp, action, target, result, and correlation identifiers
- OPEN / ACKNOWLEDGED / ARCHIVED / DELETED lifecycle semantics where supported
- Tamper resistance and retention expectations
- Correct audit capture for privileged and failed operations
- Search/filter/export permissions

### Clearance and permissions
- Level 4 Purple, Level 3 Red, Level 2 Yellow, Level 1 Green
- Separation of organizational role from security clearance
- Server-side enforcement for every sensitive endpoint and operation
- Default-deny behavior and privilege boundaries
- UI affordances must reflect but never replace backend authorization

### Company email and documents
- Inbox, sent, compose, preview, read, search, priority, reply, forward, attachments
- Document browsing, folders, metadata, permissions, clearance, download, upload, and encryption
- File size/type validation and safe storage
- Encryption at rest and in transit where applicable
- Attachment/document access control
- Clear error handling and integrity checks

### Inventory and asset management
- Categories, sections, type, condition, criticality, cost/value, reorder level, audit date, and status
- Data validation and consistent lifecycle
- Search/filter/sort/pagination
- Audit trail for changes

### Integrations and WatchTower
- Integration configuration and status
- API keys and secret rotation
- Webhooks, signature validation, replay prevention, retries, timeouts, idempotency
- Event delivery and observability
- Connection diagnostics
- WatchTower contract compatibility and failure isolation

For each feature, record whether it is implemented, verified, partially implemented, broken, absent, deprecated, or externally blocked. A placeholder or visible control is not proof of a working feature.

## 7. PHASE THREE — ROOT-CAUSE DEFECT REMEDIATION

Search systematically for:
- TODO/FIXME/XXX markers
- placeholder implementations
- hardcoded demo data presented as live
- empty event handlers
- swallowed exceptions
- broad exception handling without meaningful recovery
- dead routes and controls
- stale imports and unused dependencies
- inconsistent API schemas
- duplicated business logic
- race conditions
- unsafe shared state
- missing timeouts
- missing input validation
- missing authorization checks
- stale agent status
- duplicate alerts
- navigation reloads/flicker
- performance regressions
- incorrect lifecycle transitions
- database integrity gaps
- encryption/key handling errors
- inconsistent configuration
- platform-specific assumptions

Fix root causes, not just symptoms. Add regression tests for meaningful defects. Do not silence errors or suppress tests to make the application appear healthy.

## 8. PHASE FOUR — FRONTEND AND UI/UX OVERHAUL

Treat the UI as a professional enterprise operations and security command center.

Preserve DPN's visual identity and existing recognizable product language, but improve clarity, consistency, responsiveness, and operational usability. Use the actual design tokens/assets where possible; avoid an unnecessary wholesale redesign.

Inspect every screen, page, tab, route, menu, panel, modal, table, chart, form, notification, and interactive control.

Improve:
- Information architecture and navigation consistency.
- Command Center hierarchy and at-a-glance operational status.
- Visual distinction between healthy, degraded, offline, stale, warning, and critical states.
- Section navigation and attention counters.
- Layout, typography, spacing, contrast, icon consistency, and density.
- Responsive desktop/tablet/mobile behavior where supported.
- Tables, search, sorting, filters, pagination, and empty states.
- Forms, validation, confirmation, and safe destructive-action patterns.
- Loading, skeleton, error, retry, and offline states.
- Keyboard navigation, focus visibility, semantic labels, and accessibility.
- Notification quality and deduplication.
- Long-running operation feedback and progress.
- Clear distinction between live, cached, simulated, and unavailable data.

For dangerous controls, use explicit target summaries, clear consequences, server-side authorization, confirmation and re-authentication/step-up controls where appropriate, and visible dry-run mode. Never make emergency controls easier to trigger at the expense of safety.

Every visible button must have a real function or be clearly disabled with an explanation. No dead buttons, fake success messages, nonfunctional menus, or misleading charts.

Verify all routes and controls with browser/UI automation where available. Inspect browser console and network failures. Test realistic viewport sizes. Avoid screenshot-only verification.

## 9. PHASE FIVE — BACKEND, API, AND SERVICE ENGINEERING

Review all server code and API contracts.

Improve:
- Route organization and API consistency.
- Request/response schemas and versioning.
- Input validation and normalization.
- Authentication and authorization.
- Rate limiting and abuse controls where appropriate.
- Transaction handling and concurrency.
- Database query efficiency and indexes.
- Service boundaries and dependency injection where useful.
- Structured logging and correlation IDs.
- Timeouts, retries, backoff, circuit breaking where justified.
- Graceful startup/shutdown.
- Health/readiness endpoints.
- Background task lifecycle and failure reporting.
- Resource cleanup and connection pooling.
- Configuration validation at startup.
- Consistent error responses that do not leak internals.

Verify every UI-to-API-to-database workflow. Check that backend permissions are authoritative. Preserve compatibility or migrate all consumers together with documented changes.

## 10. PHASE SIX — AGENT PROTOCOL AND DISTRIBUTED OPERATIONS

Treat the agent/server boundary as a major security boundary.

Review agent enrollment, identity, authentication, heartbeats, telemetry, polling, commands, results, retries, updates, and revocation.

Verify:
- Unique agent identity and secure enrollment.
- Credential/key generation, storage, rotation, revocation, and recovery.
- Transport security and request authentication.
- Replay protection, timestamps/nonces, and idempotency.
- Command allowlists and typed command schemas.
- Target binding and authorization.
- Command expiry and cancellation.
- Output size limits and safe serialization.
- Heartbeat freshness and stale/offline detection.
- Duplicate/out-of-order event handling.
- Agent/server version compatibility.
- Offline recovery and reconnect behavior.
- Agent service permissions and least privilege.
- Windows and Linux installation/uninstallation/upgrade paths.
- Signed or integrity-verified updates where supported.

Never add arbitrary remote shell execution or broaden command capabilities without a documented, reviewed security design and strict authorization. Do not weaken an existing allowlist.

Use simulated agents for all tests. Verify that a test cannot accidentally connect to production agents.

## 11. PHASE SEVEN — DATABASE, BACKUP, RESTORE, AND DATA LIFECYCLE

Inspect the schema, data access layer, migrations, backups, restores, encryption transformations, and all data lifecycle operations.

Verify:
- Constraints, relationships, indexes, and referential integrity.
- Transaction boundaries and rollback behavior.
- Concurrent updates and race conditions.
- Schema migration safety and repeatability.
- Backward compatibility and upgrade paths.
- Backup consistency and integrity.
- Restore verification in an isolated disposable database.
- Error handling for corrupt, incomplete, or unavailable backups.
- Retention and audit requirements.
- Encryption coverage and metadata leakage.
- Safe handling of attachments and binary data.

Test backup and restore only with disposable synthetic data. Do not access, overwrite, or restore production data.

Never silently discard records during migration. Provide explicit migration validation and recovery guidance.

## 12. PHASE EIGHT — ENCRYPTION, KEY MANAGEMENT, AND SECRETS

The application documents encryption for sensitive records, email, attachments, documents, and backups. Verify actual implementation, not claims.

Inspect:
- Password hashing parameters and migration.
- Encryption algorithms and modes.
- Nonce/IV generation and uniqueness.
- Authentication tags and integrity verification.
- Key derivation and separation.
- Master-key generation and storage.
- Key rotation and recovery.
- Encrypted backups.
- Existing-data migration.
- Error handling for missing/wrong keys.
- Secrets and environment loading.
- Key exposure through logs, exceptions, backups, or UI.

Use established cryptographic libraries and documented algorithms. Do not invent cryptography. Do not reuse nonces where prohibited. Never store plaintext secrets in source control. Keep real keys outside the repository and tests.

Build disposable test keys and fixtures. Test correct decryption, tampering detection, wrong-key handling, rotation/migration behavior, and recovery failure paths.

A confirmed critical cryptographic defect blocks merge readiness until fixed or explicitly contained with a documented, accepted risk and appropriate owner approval.

## 13. PHASE NINE — PHYSICAL SECURITY, CCTV, AND HIGH-RISK CONTROL SAFETY

RFID, doors, CCTV, and network isolation may have real-world consequences.

Verify:
- Role and clearance checks are enforced on the server.
- High-risk actions require explicit authorization.
- UI and API enforce the same target eligibility rules.
- Target identities are unambiguous.
- Stale or offline device state is visible.
- Commands have expiry and idempotency.
- Duplicate submissions cannot create unsafe repeated actions.
- Partial failure is handled and audited.
- No action reports success before confirmed completion.
- Emergency action workflows have clear preconditions and recovery instructions.
- Simulators are isolated from live devices.

Do not attempt physical controller tests or network isolation against actual devices. Build comprehensive contract tests and simulators.

## 14. PHASE TEN — INTEGRATIONS, WEBHOOKS, AND EXTERNAL CONTRACTS

Inspect WatchTower, Discord/webhook, and other integration code.

Verify:
- Authentication and secret storage.
- HMAC/signature verification where applicable.
- Canonical request-body handling.
- Timestamp tolerance and replay protection.
- Idempotency and deduplication.
- Retry and exponential backoff.
- Delivery state and dead-letter/recovery handling where appropriate.
- Timeout and connection pooling.
- Payload schema validation.
- API version compatibility.
- Rate-limit handling.
- Error isolation.
- Audit and diagnostic visibility.

Use mock endpoints and local contract fixtures. Do not send test messages to real Discord channels, WatchTower deployments, email recipients, or other live destinations.

Do not report an integration as live/connected unless it was actually connected to an authorized test endpoint and verified.

## 15. PHASE ELEVEN — WINDOWS, LINUX, AND DEPLOYMENT

The README identifies Windows and Linux as primary targets. Verify the actual support matrix.

Test where supported:
- `run.bat`, `run.sh`
- production startup scripts
- secure startup
- service installation and restart
- environment configuration
- filesystem paths and permissions
- firewall/bind behavior
- process lifecycle and shutdown
- log rotation
- dependency installation
- Docker Compose
- systemd deployment assets
- agent installers and service definitions
- backup/restore tooling
- master-key setup/rotation tools

Check path separators, case sensitivity, encoding, process signals, service accounts, permissions, ports, and platform-specific dependencies.

Do not claim a platform is fully tested when only source inspection or a cross-platform build has been completed. If the environment lacks Windows/Linux/device access, state the exact verification boundary.

## 16. PHASE TWELVE — PERFORMANCE AND RELIABILITY

Measure before optimizing where practical.

Investigate:
- UI flicker and unnecessary full-page reloads.
- Slow section navigation.
- Excessive polling or duplicate requests.
- Stale status and delayed alert updates.
- Inefficient rendering.
- Slow API handlers.
- N+1 database queries.
- Missing indexes.
- Excessive memory growth.
- Agent reconnect storms.
- Duplicate event processing.
- Unbounded queues or logs.
- Slow startup and shutdown.
- Resource leaks.
- Poor retry behavior.

Improve polling and live updates with sensible intervals, backoff, jitter, cancellation, and freshness indicators. Avoid hammering agents or services. Ensure background work is bounded and observable.

Add practical performance checks or benchmarks for critical paths. Do not optimize blindly or introduce unnecessary infrastructure.

## 17. PHASE THIRTEEN — AUTOMATED TESTING STRATEGY

Create a test matrix covering all critical subsystems and user workflows.

### Unit tests
- Business rules and validation.
- Clearance and permission policy.
- Command eligibility and state transitions.
- Alert deduplication and lifecycle.
- Agent identity and message validation.
- Encryption wrappers and key errors.
- Database/service logic.
- Webhook signature and replay validation.
- Frontend utilities and components.

### Integration tests
- Frontend/backend contracts.
- API/database behavior.
- Authentication and authorization.
- Agent protocol with simulated agents.
- Command queue and result lifecycle.
- Alerts and audit events.
- Email/document flows using fake providers and synthetic files.
- Backup/restore using disposable databases.
- Webhook and WatchTower adapters using local mock servers.

### End-to-end tests
Exercise realistic complete flows, adapted to actual implemented functionality:
1. Start the application in a test environment.
2. Authenticate with a test identity.
3. Load the Command Center.
4. Navigate each major section.
5. Create/update/search an asset.
6. Register or simulate an agent.
7. Receive heartbeat and metrics.
8. Generate and clear/acknowledge a simulated alert.
9. Queue an allowed simulated command and observe result.
10. Verify denied command behavior for insufficient clearance.
11. Verify audit records for allowed and denied actions.
12. Exercise simulated RFID/door and CCTV events.
13. Exercise document/email operations with synthetic data.
14. Configure and test a local webhook integration.
15. Verify offline, timeout, and recovery states.
16. Log out and verify session behavior.

### Security tests
- Unauthorized access.
- Privilege escalation.
- Role/clearance separation.
- Direct API authorization bypass.
- CSRF/XSS/injection risks as applicable.
- Request replay.
- Forged agent messages.
- Invalid signatures.
- Path traversal and unsafe file uploads.
- Secret leakage.
- Key/tamper failure handling.
- Dangerous-action dry-run safeguards.

### Failure and resilience tests
- Database unavailable.
- Agent offline.
- Integration unavailable.
- Invalid credentials.
- Expired command.
- Duplicate event.
- Malformed payload.
- Timeout.
- Partial operation failure.
- Restart during queued work.
- Corrupt test backup.
- Missing configuration.

Use the existing test framework where suitable. Add new tooling only when justified and maintainable.

## 18. PHASE FOURTEEN — TEST EXECUTION AND REPAIR LOOP

Tests must be executed, not merely written.

For each failure:
1. Capture exact command, output, and environment.
2. Identify whether it is pre-existing or introduced.
3. Determine root cause.
4. Fix the underlying defect.
5. Add a regression test.
6. Rerun the focused test.
7. Rerun the relevant subsystem suite.
8. Rerun broader tests if shared code or contracts changed.
9. Update the quality report and tracker.

Never:
- Mark an unexecuted test as passing.
- Replace real assertions with trivial checks.
- Skip a failing test to claim success.
- Weaken security checks to get green CI.
- Hide warnings or errors.
- fabricate device, integration, or deployment test results.

If a test is blocked by missing credentials, devices, OS, external services, or infrastructure, create a safe simulated test where possible and record what remains physically/external unverified.

## 19. PHASE FIFTEEN — DEPENDENCIES, SUPPLY CHAIN, AND CI/CD

Review:
- Python dependencies and pinned versions.
- JavaScript/frontend dependencies and lock files.
- GitHub Actions versions and immutable SHA pinning policy.
- Explicit workflow permissions.
- CodeQL and security scanning.
- Secret scanning.
- SBOM generation.
- License/dependency records.
- Build/test matrices.
- Artifact provenance and release workflows.
- PR templates and CODEOWNERS.
- Reusable organization governance workflow.
- Required checks and merge policy.

Reassess former Dependabot PRs #20–#24. Do not automatically reuse their old proposed versions. Check current upstream releases, compatibility, changelogs, support windows, and action pinning requirements. Update paired CodeQL init/analyze references consistently. Update lock files using the repository's real package manager.

Reassess PR #19 governance intent and implement the current valid version only after confirming the reusable workflow reference, inputs, and repository policy.

Do not create a workflow that claims success while skipping the real tests. Do not make checks optional merely to clear the PR. Do not grant excessive token permissions. Use least-privilege permissions at workflow/job level.

## 20. PHASE SIXTEEN — CODE ORGANIZATION AND TECHNICAL DEBT

Identify and safely resolve:
- Duplicate implementations.
- Dead code and unused modules.
- Obsolete compatibility code.
- Repeated business logic.
- Unused dependencies.
- Unreferenced assets.
- Stale scripts.
- Conflicting configuration.
- Circular dependencies.
- Overly large modules.
- Unclear ownership boundaries.
- Inconsistent naming and typing.
- Unnecessary abstractions.
- Fragile global state.

Before removing code, verify references across runtime, tests, startup scripts, packaging, deployment, docs, and dynamic imports. Preserve backward compatibility when needed. Add regression tests before removing old paths.

Improve modularity, type annotations, docstrings, error boundaries, and maintainability without performing gratuitous rewrites.

## 21. PHASE SEVENTEEN — DOCUMENTATION AND OPERATIONS

Update authoritative docs so they describe the actual code.

Review:
- README and quick start
- Architecture
- Project structure
- API and agent protocol
- Deployment
- Windows/Linux installation
- Security and threat model
- Encryption and key management
- Database and migrations
- Backup and restore
- Integrations and webhook contracts
- Clearance/permissions
- Emergency-control safety
- Testing
- Troubleshooting
- Release process
- Support and contribution instructions

Avoid creating another pile of version-specific README files. Prefer updating authoritative documents and moving historical release notes into a clearly organized archive when safe.

Add or update, if no equivalent exists:
- `docs/DEVELOPMENT_COMPLETION_TRACKER.md`
- `docs/QUALITY_AND_TEST_RESULTS.md`
- `docs/ARCHITECTURE_DECISIONS.md`
- `docs/SECURITY_AND_OPERATIONAL_SAFETY_REVIEW.md`

Each document must be useful, concise, current, and evidence-based.

## 22. CONTINUOUS AUTONOMOUS DEVELOPMENT LOOP

Use this loop repeatedly:

DISCOVER → PRIORITIZE → INVESTIGATE → DESIGN → IMPLEMENT → TEST → REPAIR → REVIEW → DOCUMENT → REASSESS.

Prioritize:
1. Critical security/data-integrity issues.
2. Startup/build failures.
3. Broken core operations and authorization.
4. Agent/control protocol correctness.
5. Backend/API defects.
6. Frontend workflows and UX.
7. Encryption, backup, and restore reliability.
8. Integrations and platform support.
9. Performance and reliability.
10. Technical debt and documentation.
11. Valuable nonessential enhancements.

After completing the initial backlog, inspect the repository again. Fix defects uncovered by earlier fixes. Search for remaining placeholders and incomplete workflows. Review test coverage gaps. Do not treat the first audit as exhaustive.

Do not ask the user to approve normal engineering choices. Use conservative, reversible decisions consistent with architecture. Request authorization only for destructive, production-impacting, externally consequential, or genuinely ambiguous decisions that cannot be safely resolved.

If the Copilot session is interrupted or reaches a context/execution limit:
- Commit safe completed work.
- Update the tracker and reports.
- Record exact completed phases.
- Record exact next actions.
- Record tests run and failures.
- Preserve branch state.
- Resume from the last verified checkpoint.
Never report completion merely because the session ended.

## 23. REQUIRED QUALITY ARTIFACTS

Maintain a completion tracker with:
- ID
- subsystem
- finding
- severity
- root cause
- implementation
- test
- evidence
- status
- blocker

Maintain a test matrix with:
- test name
- purpose
- command
- environment
- result
- evidence/log reference
- limitations

Maintain an architecture decision log for significant decisions.

Use accurate states: NOT STARTED, INVESTIGATING, IN PROGRESS, IMPLEMENTED, VERIFIED, BLOCKED, ACCEPTED LIMITATION.

Never mark an item VERIFIED without actual evidence.

## 24. FINAL INDEPENDENT REVIEW

After all implementation work:
1. Inspect the full diff against main.
2. Review every changed file.
3. Check for accidental secrets, generated data, databases, backups, or private operational content.
4. Check API compatibility and migrations.
5. Check dangerous-action safeguards.
6. Check permissions and clearance enforcement.
7. Check test quality and coverage.
8. Run all available required tests/builds.
9. Inspect actual GitHub check runs on the current PR head SHA.
10. Inspect review status and mergeability.
11. Confirm no merge conflicts.
12. Confirm documentation matches implementation.
13. Revisit every unresolved tracker item.
14. Run a final regression pass.

## 25. STRICT MERGE-READINESS GATE

Do not call this PR merge-ready because it compiles or because most tasks are done.

### Gate A — Build
All applicable production builds and dependency installation checks pass. Supported startup paths work in available environments.

### Gate B — Core functionality
All critical user workflows and control-plane workflows are implemented and verified. No critical dead controls, broken routes, contract mismatches, or data-loss defects remain.

### Gate C — Safety and authorization
All privileged actions enforce server-side role/clearance and target eligibility. Dangerous real-world actions are not triggered in tests. Dry-run/simulation is isolated. No critical security flaw remains.

### Gate D — Data and encryption
Database integrity, migration behavior, encryption paths, key handling, backup/restore tests, and failure behavior are verified using synthetic test data.

### Gate E — Testing
Required unit, integration, frontend/UI, end-to-end, regression, and security checks pass. Untestable physical/external environments are explicitly disclosed. No test has been falsified or weakened.

### Gate F — Platform
Windows and Linux paths are verified to the extent available. Source inspection is not equivalent to actual OS execution. Any unavailable environment is stated.

### Gate G — CI and GitHub
Inspect actual PR checks on the latest head SHA. All required checks must be completed successfully. No required check may be pending or failing. Confirm repository-required approvals and merge queue/policy requirements. Do not bypass them.

### Gate H — Code and docs
Final diff is reviewed, no accidental sensitive data is committed, documentation is accurate, and no unresolved critical technical debt remains.

### Gate I — Release decision
State one exact status:
- NOT READY
- BLOCKED
- READY FOR HUMAN REVIEW
- MERGE READY

Use MERGE READY only if all required technical gates are satisfied and the repository's actual merge conditions are met. If a required human approval remains, use READY FOR HUMAN REVIEW, not MERGE READY. If checks or external environments are unavailable, disclose the blocker and do not overstate readiness.

A documented noncritical limitation may remain only if it does not violate repository policy, introduce unacceptable risk, or break a promised critical workflow.

## 26. REQUIRED FINAL PR REPORT

Publish a detailed final report in the PR description or a dedicated report document, including:

1. Final readiness status.
2. Executive summary.
3. Architecture and repository findings.
4. Features completed.
5. Defects fixed and root causes.
6. UI/UX changes.
7. Backend/API/agent changes.
8. Security and operational-safety review.
9. Database/encryption/backup results.
10. Integration results.
11. Windows/Linux/platform verification.
12. Dependencies and CI/governance changes.
13. Technical debt removed.
14. Exact test commands and results.
15. Actual GitHub checks and their current conclusions.
16. Remaining issues and external blockers.
17. Manual user-testing instructions.
18. Exact reason the PR is or is not merge-ready.

Include links to relevant CI runs, logs, and artifacts where available. Never fabricate evidence.

## 27. FINAL INSTRUCTION

Take ownership of the engineering work in this branch.

Read the actual source. Understand the system. Improve the product. Fix defects. Complete workflows. Strengthen security. Improve performance. Improve the UI. Clean up architecture. Expand testing. Execute the tests. Repair regressions. Verify all supported environments that are available.

Look for meaningful improvements beyond this document, but do not add unnecessary features or weaken the product's operational safety.

**Do not stop at a plan. Do not stop at an audit. Do not stop after the first successful build. Do not wait for the user to say continue.**

Continue until the addressable work is complete and the final release-readiness gate has been evaluated with evidence.

**Tell the user clearly when PR #<PR_NUMBER> is genuinely MERGE READY. Do not merge it. The user makes the final merge decision.**

DPN TECHNOLOGY  
“We Develop what doesn't exist. We Pioneer what comes next. We Navigate the future.”  
**DEVELOP. PIONEER. NAVIGATE.**
