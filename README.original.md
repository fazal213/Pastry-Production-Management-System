# PastryManagement

A team-developed full-stack web application built using React, Node.js, Express, TypeScript, Prisma, and MySQL.

## Technology Stack

### Frontend
- React
- Vite
- TypeScript
- Tailwind CSS v4
- React Router

### Backend
- Node.js
- Express.js
- TypeScript
- CORS
- dotenv

### Database and ORM
- MySQL 8.0
- Prisma ORM 7

### Planned Technologies
- JWT authentication (implementation will depend on the finalized authentication requirements)

## Project Structure

```text
PastryManagement/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── package.json
│   └── vite.config.ts
│
├── backend/
│   ├── prisma/
│   │   └── schema.prisma
│   ├── src/
│   │   └── server.ts
│   ├── generated/          # Generated Prisma Client (not committed)
│   ├── .env.example
│   ├── prisma7.config.ts
│   └── package.json
│
├── .gitignore
└── README.md
```

## Prerequisites

Install the following software before setting up the project:

- [Node.js 24 LTS](https://nodejs.org/)
- [MySQL 8.0](https://dev.mysql.com/downloads/mysql/)
- [Git](https://git-scm.com/)
- [Visual Studio Code](https://code.visualstudio.com/)

Check your installations:

```bash
node -v
npm -v
git --version
```

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/fazal213/Pastry-Production-Management-System.git
```

Navigate to the project directory:

```bash
cd Pastry-Production-Management-System
```

### 2. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 3. Install Backend Dependencies

Open another terminal at the project root:

```bash
cd backend
npm install
```

### 4. Configure MySQL Database

Start your MySQL Server.

Create a local database using MySQL:

```sql
CREATE DATABASE rajabojun_pastry_mng_db;
```

Each team member should create their own local database.

### 5. Configure Environment Variables

Navigate to the backend directory.

Create a local `.env` file from the example:

**Windows CMD:**

```cmd
copy .env.example .env
```

Open `backend/.env` and update the database connection details:

```env
PORT=5000
DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/rajabojun_pastry_mng_db"
```

Replace `YOUR_PASSWORD` with your own local MySQL password.

**Important:**
- Never commit `.env` files.
- Never share database passwords or other secrets.
- Keep `.env.example` updated with placeholder values only.

### 6. Validate Prisma Configuration

From the backend directory:

```bash
npx prisma validate
```

This checks the Prisma schema and configuration.

**Database development status:** The Prisma schema is initialized, but the actual application data models and migrations have not yet been finalized. Do not create migrations until the team agrees on the database design.

## Running the Application

Run the frontend and backend in separate terminals.

### Start Backend

From the backend directory:

```bash
npm run dev
```

Backend API:

```text
http://localhost:5000
```

### Start Frontend

From the frontend directory:

```bash
npm run dev
```

Frontend application:

```text
http://localhost:5173
```

Vite may select another available port if port 5173 is already in use. Use the URL shown in the terminal.

## Git Workflow for Team Members

Before starting work, update your local repository:

```bash
git pull origin main
```

Create a separate branch for your task:

```bash
git checkout -b feature/your-feature-name
```

After making changes:

```bash
git add .
git commit -m "Describe your changes"
git push -u origin feature/your-feature-name
```

Then create a Pull Request on GitHub to merge your branch into `main`.

Avoid committing:
- `node_modules/`
- `.env` files
- Generated build output
- Database passwords and other secrets

## Current Development Status

- [x] Repository and project structure initialized
- [x] React + Vite + TypeScript configured
- [x] Tailwind CSS v4 installed and tested
- [x] React Router installed and tested
- [x] Express + TypeScript backend initialized
- [x] MySQL server configured
- [x] Prisma 7 initialized and validated
- [ ] Finalize updated system requirements
- [ ] Design and implement database models
- [ ] Create database migrations
- [ ] Develop backend API endpoints
- [ ] Develop actual frontend pages
- [ ] Implement authentication as required
- [ ] Integrate frontend and backend
- [ ] Testing and deployment

## Important Team Notes

1. Each team member must run `npm install` inside both `frontend` and `backend` after cloning or pulling dependency changes.
2. Each team member must configure their own local MySQL database and `backend/.env` file.
3. Do not commit `node_modules`, `.env`, or generated Prisma Client files.
4. Pull the latest changes before starting new work.
5. Use feature branches and Pull Requests to integrate team contributions.
6. Coordinate database schema changes with the team before creating migrations.

---

**Project:** PastryManagement  
**Repository:** https://github.com/fazal213/Pastry-Production-Management-System.git