# Raja Bojun — Pastry Production Management System

Final documentation pack | 7 December 2026 | Source commit `2ec833dfac386c770120d47d97c394da1b7aec43`

Internal desktop-oriented application for two pastry outlets. Administrators manage ingredients, recipes, orders, production, reports, employee accounts and audit history. Clerks place one order per outlet per Sri Lankan calendar day and follow its status.

## Documentation index

| File | Purpose |
|---|---|
| 01-Requirements.md | As-built SRS and acceptance criteria |
| 02-Architecture-and-Data.md | Architecture, data dictionary, diagram guide |
| 03-API-Reference.md | All API routes, inputs and access |
| 04-Testing-Report.md | Recorded tests, evidence and gaps |
| 05-Administrator-Manual.md | Operational guide |
| 06-Clerk-Manual.md | Outlet employee guide |
| 07-Installation-and-Deployment.md | Local installation and proposed production setup |
| 08-Maintenance-and-Handover.md | Backups, operations and PR checklist |
| diagrams/ | Editable DOT/Mermaid and exported SVG/PNG diagrams |

Source evidence: final uploaded Git archive, local screenshots provided by the developer, and archived Postman test definitions. No live database connection or independent test rerun was performed for this documentation. The Word report is a consolidated submission-oriented overview; the Markdown files contain more detailed technical and operational reference material. No credentials or database contents are included.

## Quick start (Windows PowerShell)

Install Node.js 24 LTS, Git and MySQL 8. Follow `07-Installation-and-Deployment.md` for a new local database and private environment configuration. From the repository root, run `npm ci` in each package; in backend run `npm run db:generate`, `npm run db:deploy`, `npm run check`, `npm test`; start `npm run dev`. In a second terminal run frontend `npm run dev`. Visit http://localhost:5173. Backend health: http://localhost:5000/api/health.

There is no backend build script: `npm start` runs `tsx src/server.ts`. Production must retain that runtime and generated Prisma client or adopt a separately verified compiled build. Do not copy live credentials into Git.

## Repository integration
Copy the Markdown references and `diagrams/` into a new `docs/` directory in your existing repository. This preserves the current root README and previous migration notes. The documentation index can serve as `docs/README.md`; link it from the existing project README. Keep the optional Word report and evidence screenshots outside Git unless the team explicitly approves publishing them.
