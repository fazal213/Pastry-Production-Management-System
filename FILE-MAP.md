# Files to edit in VS Code

This implementation is integrated against your uploaded working tree. Paths are relative to the project root.

| Path | Purpose |
|---|---|
| `frontend/src/App.tsx` | Shared sidebar, topbar, role-aware routing, login state, account settings |
| `frontend/src/Topbar.tsx` | Dashboard search and order update popover |
| `frontend/src/Auth.tsx` | Login, signup, forgot/reset, Google controls |
| `frontend/src/Dashboard.tsx` | Admin and clerk dashboards, period selection, summaries |
| `frontend/src/Orders.tsx` | Admin outlet tabs, status changes, adjusted recipe dialog, clerk new order/history |
| `frontend/src/Materials.tsx` | Material CRUD, search, selection, CSV |
| `frontend/src/Recipes.tsx` | Recipe list, add/modify modal, automatic unit cost, CSV |
| `frontend/src/Production.tsx` | Production/wastage editing, outlet, reason and history |
| `frontend/src/Reports.tsx` | Weekly/monthly date range, calculated totals, report print |
| `frontend/src/components.tsx` | SVG icons, dynamic graph, logo, modal, pagination |
| `frontend/src/api.ts` | API calls, data fetching, date/unit utilities, CSV |
| `frontend/src/types.ts` | TypeScript frontend models |
| `frontend/src/index.css` | Global CSS, screenshot-based layout, responsive/print styles |
| `frontend/src/main.tsx` | React application entry point |
| `frontend/public/logo.svg` | Original supplied logo |
| `frontend/index.html` | HTML app root, title, referrer privacy |
| `frontend/vite.config.ts` | Vite, React, Tailwind, local API proxy |
| `frontend/package.json`, `tsconfig.json` | Dependencies, compiler configuration |
| `backend/src/server.ts` | Express endpoints, JWT, permission checks, OAuth, reset mail, validation and business rules |
| `backend/src/db.ts` | Prisma MariaDB adapter, MySQL connection |
| `backend/src/security.ts` | Salted scrypt password hashes and reset-token digest |
| `backend/src/create-user.ts` | Private CLI account creation |
| `backend/src/seed.ts` | Optional illustrative catalogue |
| `backend/prisma/schema.prisma` | User, password reset, material, recipe, ingredient, order, order item, production |
| `backend/prisma/migrations/` | Initial SQL migration, migration provider lock |
| `backend/prisma.config.ts` | Prisma 7 config using DATABASE_URL |
| `backend/.env.example` | Placeholder configuration; copy locally to .env, never publish credentials |
| `backend/create-database.example.sql` | Workbench database/user creation template |
| `backend/package.json`, `tsconfig.json` | Backend dependencies, scripts, compiler settings |
| `.gitignore` | Secret/generated file exclusions; merge with original |

Backend code is grouped by route section in server.ts to make the initial project easy to navigate. In later team work, split into routes/controllers/services/middleware. The original README is retained as README.original.md. The frontend dependency manifest and lockfile are unchanged; the backend lockfile must be refreshed locally. The old App.css is removed because index.css now contains the complete styles.
