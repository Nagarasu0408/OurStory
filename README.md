# CoWrite — Collaborative Story Writing Platform

A collaborative online book-writing platform where multiple authors can create story rooms, write together in real time, protect each author's writing blocks, and publish completed books.

## Tech stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node.js, Express
- **Database:** MongoDB with Mongoose
- **Editor (planned):** Tiptap
- **Real-time collaboration (planned):** Yjs + WebSocket provider
- **Authentication (planned):** JWT + refresh tokens

## Prerequisites

- Node.js 20 or later
- npm
- MongoDB local instance or MongoDB Atlas connection string

## Setup

From the project root:

```bash
npm run install:all
```

Create the backend environment file:

```bash
cp server/.env.example server/.env
```

On Windows PowerShell:

```powershell
Copy-Item server/.env.example server/.env
```

Update `MONGO_URI` in `server/.env` with your MongoDB connection string.

Start both applications:

```bash
npm run dev
```

- Frontend: http://localhost:5173
- Backend health check: http://localhost:5000/api/health

You can also start them separately:

```bash
npm run dev:server
npm run dev:client
```

## Current implementation

This first foundation step includes:
- React + TypeScript + Vite frontend.
- Express backend.
- Optional MongoDB connection.
- API health-check endpoint.
- Environment variable examples.
- Basic responsive landing/dashboard shell.

Authentication, books, story rooms, the rich-text editor, real-time collaboration, block locking, and publishing will be added in the following development steps.

## Project layout

```text
cowrite-platform/
├── client/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/
│   ├── src/
│   │   ├── config/db.js
│   │   ├── routes/health.routes.js
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── package.json
```
