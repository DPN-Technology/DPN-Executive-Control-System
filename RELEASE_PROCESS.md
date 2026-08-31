# DPN Technology Release Process

This document defines the minimum release discipline for **DPN-Executive-Control-System**.

## Prepare
1. Merge approved changes into the intended release branch.
2. Update all applicable application-visible version locations.
3. Update `README.md`, `CHANGELOG.md`, and affected deployment/security/recovery documentation.
4. Confirm no live credentials, databases, backups, keys, runtime state, or private exports are tracked.

## Validate
- Main CI passes.
- Relevant regression/smoke tests pass.
- Installer/startup and upgrade paths are tested when applicable.
- Backup/recovery or rollback impact is reviewed.
- Security/permission changes receive explicit review.
- User-visible version information is consistent.

## Tag
After validation:

```bash
git checkout main
git pull --ff-only
git tag -a <version> -m "DPN-Executive-Control-System <version>"
git push origin <version>
```

## GitHub Release
Create a GitHub Release from the approved tag and include major features, fixes, security changes, breaking changes, migration steps, known limitations, and rollback notes.

Attach only approved distributable artifacts. Include SHA-256 checksums for release binaries where practical.

## Hotfixes
Reproduce the defect, add regression coverage where possible, make the smallest safe correction, pass CI, increment the version, update release notes, and publish a new tag/release rather than silently replacing an existing release.
