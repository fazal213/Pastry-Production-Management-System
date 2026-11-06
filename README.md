# PastryManagement

A team-developed web application built using React, Node.js, Express, TypeScript, Prisma and MySQL.

## Technology Stack

### Frontend
- React
- Vite
- TypeScript
- Tailwind CSS (planned)
- React Router (planned)

### Backend
- Node.js
- Express.js
- TypeScript
- JWT Authentication (planned)
- Prisma ORM 7.10.1

### Database
- MySQL 8.0

## Prerequisites

Install the following software:

- Node.js 24 LTS
- Git
- MySQL Server 8.0
- Visual Studio Code (recommended)

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd PastryManagement
```

### 2. Install frontend dependencies

```bash
cd frontend
npm install
```

### 3. Install backend dependencies

Open another terminal:

```bash
cd backend
npm install
```

### 4. Configure environment variables

Inside the `backend` folder, create a `.env` file using `.env.example` as a reference.

Set your local MySQL connection details:

```env
PORT=5000
DATABASE_URL="mysql://root:YOUR_PASSWORD@localhost:3306/rajabojun_pastry_mng_db"
```

Replace `YOUR_PASSWORD` with your local MySQL password.

### 5. Create the local database

In MySQL, execute:

```sql
CREATE DATABASE rajabojun_pastry_mng_db;
```

### 6. Start the backend

```bash
cd backend
npm run dev
```

### 7. Start the frontend

In another terminal:

```bash
cd frontend
npm run dev
```

## Team Development Guidelines

- Pull the latest changes before starting work.
- Create a separate feature branch for each task.
- Do not commit `.env` files or passwords.
- Commit `package.json` and `package-lock.json` whenever dependencies change.
- Commit Prisma schema and migration files.
- Apply shared database migrations to your local database after pulling changes.

## Project Status

Initial development environment configured. UI development and application features are in progress.