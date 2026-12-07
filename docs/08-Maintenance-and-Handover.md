# 08 | Maintenance, risks and Git handover

## Routine operations
- Back up MySQL structure/data to private encrypted storage, including migration history; agree retention, access and recovery objectives. Test restoration to an isolated DB. MySQL Workbench Server > Data Export provides a local option. Keep backups out of Git.
- Review audit events, server errors, SMTP failures, database availability and disk usage. Do not log passwords, session tokens or invitation/reset codes. AuditLog is not tamper-proof against database administrators.
- Review active accounts and outlet assignments; revoke invitations and deactivate departed employees. Use CLI only for authorized administrator creation. Rotate secrets securely if exposed.
- Re-run npm audits, TypeScript, lint, tests and API checks after dependency changes. Review lockfile updates; avoid forced upgrades. Test migrations on a copy and coordinate rollback with database backup; do not reverse only source after incompatible schema changes.

## Known boundaries and improvements
| Topic | Current boundary / recommendation |
|---|---|
| Desktop-only verification | Mobile/tablet, detailed accessibility remain unverified |
| Logout | Cookie cleared; copied JWT not explicitly revoked at logout; consider server-side session revocation |
| Rate limits | In-memory, per-process; configure shared store and proxy trust for deployment |
| Audit | Covers successful business operations, not comprehensive auth/security events; restrict DBA privileges |
| Notification retention | No purge policy, no prior browser state imported; plan retention and indexes as volume grows |
| Data volumes | Orders and production lists limited to 500; dashboard reads all scoped history; introduce server pagination/aggregation and load testing |
| Historical snapshots | MIGRATION records reconstructed, not original; no inventory valuation or actual full production expenditure |
| Soft deletion | Production only; archived records still block recipe deletion; prior hard-deleted data cannot be recovered without backup |
| Recipe bulk delete | Individual operations can partially succeed; do not imply atomic bulk behavior |
| Deployment | No production build/start artifact for backend, no proven production host/HTTPS/SLA |

## Git collaboration
From project root run `git status`, `git branch --show-current`, `git log -1 --oneline`, `git diff`. Review `git check-ignore backend/.env` and `git ls-files -- backend/.env`. Check tracked Postman environment has only empty credentials. The final archive also contains a file named `tatus`; inspect its purpose before keeping it in the PR (do not remove without review). Add the documentation files selectively, review `git diff --cached`, commit with an accurate message, push your actual feature branch and open a PR into the team's agreed target. Do not merge directly into main without review.

Suggested documentation commit: `git commit -m "Document tested pastry management system and handover"`. On the feature branch: `git push -u origin HEAD` (after verifying remote and branch). Include source commit, test results, migration instructions, security notes and outstanding production/mobile verification in PR. Never include filled Postman credentials or backup SQL. Do not claim team approval or deployment until completed.

## Release acceptance gates
1. Team reviews source and five migrations; clean install verified on another workstation.
2. Manual business workflows confirmed on isolated data; retain redacted API run evidence.
3. Production configuration, HTTPS, backup/restore, external providers and session security verified.
4. Approved release and rollback plan; owner assigned for ongoing maintenance.
