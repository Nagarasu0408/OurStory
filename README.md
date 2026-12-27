<h1  align="center"> OurStory — Collaborative Story Writing Platform </h1>
# 

<p align="center">
  <strong>Write Together. Create Stories. Build Worlds.</strong>
</p>

<p align="center">
  A real-time collaborative writing platform where authors can create, edit, and develop stories together in a shared digital workspace.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Frontend-React%20%7C%20TypeScript-blue" />
  <img src="https://img.shields.io/badge/Backend-Node.js%20%7C%20Express-green" />
  <img src="https://img.shields.io/badge/Database-MongoDB-brightgreen" />
  <img src="https://img.shields.io/badge/Collaboration-Hocuspocus-purple" />
</p>

---

## 📖 About the Project

**OurStory** is a collaborative story-writing platform designed to bring multiple writers together in a shared creative environment.

Instead of writing stories independently in separate documents, users can collaborate in real time, develop chapters, organize their writing, and build complete stories together.

OurStory aims to provide a seamless writing experience with synchronized editing, user authentication, shared workspaces, and a modern writing interface.

The platform focuses on making collaborative storytelling simple, organized, and accessible.

<img src="./Images/mermaid-diagram.png" align="center" />



## ✨ Features

### 👤 User Authentication
- Individual user accounts
- Login and registration
- Personalized writing workspace
- User-based content management

### ✍️ Collaborative Writing
- Real-time collaborative document editing
- Shared writing environment
- Live synchronization between collaborators
- Rich text editing experience
- Continuous story development

### 📚 Story Management
- Create and manage stories
- Organize writing into chapters
- Develop long-form content
- Manage collaborative writing sessions

### 🌐 Real-Time Collaboration
- WebSocket-based communication
- Hocuspocus collaboration server
- Collaborative document synchronization
- Awareness and collaboration state support

### 🎨 Modern User Interface
- React-based frontend
- TypeScript for maintainable development
- Interactive writing workspace
- Responsive application structure

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React | Frontend UI |
| TypeScript | Type-safe frontend development |
| Vite | Frontend development and build tooling |
| Node.js | Backend runtime |
| Express.js | REST API and backend services |
| MongoDB | Database |
| Mongoose | MongoDB object modeling |
| Hocuspocus | Real-time collaboration server |
| Yjs | Collaborative document synchronization |
| WebSocket | Real-time communication |
| Git & GitHub | Version control and source management |
| Vercel | Frontend deployment |
| Render | Backend deployment |

*Update this list if your actual dependencies differ.*

---

## 📁 Project Folder Structure

```text
OurStory/
│
├── client/
│   ├── public/
│   │
│   ├── src/
│   │   ├── assets/
│   │   │
│   │   ├── components/
│   │   │   └── Reusable UI components
│   │   │
│   │   ├── pages/
│   │   │   ├── WritingBlockEditor.tsx
│   │   │   └── Application pages
│   │   │
│   │   ├── services/
│   │   │   └── API and frontend services
│   │   │
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── styles/
│   │
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   └── Database configuration
│   │   │
│   │   ├── models/
│   │   │   └── MongoDB models
│   │   │
│   │   ├── routes/
│   │   │   └── API routes
│   │   │
│   │   ├── controllers/
│   │   │   └── Request handlers
│   │   │
│   │   ├── middleware/
│   │   │   └── Backend middleware
│   │   │
│   │   ├── server.js
│   │   └── collaboration.mjs
│   │
│   ├── package.json
│   └── .env
│
├── .gitignore
├── README.md
└── package.json (if root workspace scripts exist)
```

*Folder tree is a documentation example. Some folders may not exist in your current repository.*

---

## 🚀 Getting Started

Follow these instructions to run OurStory locally.

### Prerequisites

Install the following tools before starting:

- [Node.js](https://nodejs.org/) — LTS version
- [npm](https://www.npmjs.com/)
- [Git](https://git-scm.com/)
- [MongoDB Atlas](https://www.mongodb.com/atlas) or local MongoDB
- [Visual Studio Code](https://code.visualstudio.com/) (recommended)

### 1. Clone the Repository

```bash
git clone https://github.com/Nagarasu0408/OurStory.git
```

Navigate into the project:

```bash
cd OurStory
```

### 2. Install Frontend Dependencies

```bash
cd client
npm install
```

### 3. Install Backend Dependencies

Open a new terminal from the project root:

```bash
cd server
npm install
```

### 4. Configure Environment Variables

Create a `.env` file inside the `server` folder.

Example:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret_key
CLIENT_URL=http://localhost:5173
```

Add any additional variables required by your backend configuration.

**Important:** Environment variable names must match the names actually used in your source code.

Never commit real database credentials, authentication secrets, or private API keys to GitHub.

### 5. Start the Frontend

Open a terminal:

```bash
cd OurStory/client
npm run dev
```

Vite typically starts the frontend at:

```text
http://localhost:5173
```

### 6. Start the Backend

Open another terminal:

```bash
cd OurStory/server
npm start
```

If your server package does not have a `start` script, use the command defined in its `package.json`.

Example:

```bash
node src/server.js
```

The backend should start on the port configured in your environment variables.

### 7. Start the Collaboration Server

Open another terminal:

```bash
cd OurStory/server
node src/collaboration.mjs
```

Configure the frontend to connect to the correct collaboration WebSocket URL.

The collaboration server must be running for real-time editing to work.

---

## 🔧 Development Workflow

Start the following services during local development:

| Service | Purpose |
|---|---|
| React + Vite | Frontend application |
| Express | REST API |
| MongoDB | Persistent application data |
| Hocuspocus | Collaborative editing server |

Each service must use the correct connection URL and port.

---

## 🌍 Deployment

### Frontend — Vercel

1. Open [Vercel](https://vercel.com/)
2. Import the OurStory GitHub repository
3. Configure the project root directory as `client`
4. Select the detected React/Vite framework
5. Configure the build command:

```bash
npm run build
```

6. Set the output directory:

```text
dist
```

7. Add the required frontend environment variables
8. Click Deploy

### Backend — Render

1. Open [Render](https://render.com/)
2. Create a new Web Service
3. Connect the OurStory GitHub repository
4. Set the root directory to `server`
5. Configure:

```text
Build Command: npm install
Start Command: npm start
```

6. Add backend environment variables
7. Deploy the service

### Database — MongoDB Atlas

1. Create a MongoDB Atlas account
2. Create a database cluster
3. Configure database access credentials
4. Configure network access
5. Copy the MongoDB connection URI
6. Add the URI to the backend environment variables

### Real-Time Collaboration

The Hocuspocus collaboration server must be deployed as a persistent Node.js service that supports WebSocket connections.

Configure the frontend to use the deployed collaboration server URL.

---

## 🔐 Security

- Store sensitive credentials in environment variables.
- Never expose MongoDB credentials in frontend code.
- Use secure authentication practices.
- Validate API requests on the backend.
- Restrict database access appropriately.
- Use HTTPS and secure WebSocket connections in production.
- Configure CORS for trusted frontend domains.

---

## 🎯 Project Goals

OurStory aims to:

- Encourage collaborative creative writing.
- Provide a shared digital writing environment.
- Simplify multi-author story development.
- Support long-form writing and chapter organization.
- Enable authors to work together without losing individual contributions.
- Create a modern platform for collaborative storytelling.

---

## 🔮 Future Enhancements

- Advanced rich-text editor
- Collaborative chapter management
- Writer invitations and team permissions
- Comments and reactions
- Version history and document recovery
- Export stories to PDF and EPUB
- Public story publishing
- Reader community and feedback
- Advanced author collaboration tools

---

## 👨‍💻 Author

**Nagarasu P**

Software Engineer | Full-Stack Developer

GitHub: [@Nagarasu0408](https://github.com/Nagarasu0408)

---

## 📌 Repository

[OurStory — GitHub Repository](https://github.com/Nagarasu0408/OurStory)

---



# OverView

# Collaborative Story Writing Platform

A real-time collaborative book-writing platform where multiple authors can create, join, and write stories together in a shared online workspace. Each user has an individual account, while story rooms allow teams of writers to co-author the same book using a Word-style editor.

## Overview

The platform brings together collaborative writing, author attribution, controlled editing, and a public book library. Writers can work together in real time, see shared content, and publish completed books once they meet the platform's page-count requirements.

## Key Features

### User Accounts & Profiles
- Individual user registration and login.
- Personal author profile and writing activity.
- Dashboard for personal books, drafts, and joined story rooms.

### Collaborative Story Rooms
- Create a room for a new book or story.
- Invite multiple users to collaborate.
- Manage room members and their access permissions.
- Multiple authors can work on the same book simultaneously.
- Automatically save writing progress.

### Word-Style Writing Editor
- Rich-text editing experience inspired by Microsoft Word.
- Formatting tools such as bold, italic, underline, headings, and paragraph alignment.
- Chapter and page organization.
- Word count and book preview.
- Autosave and undo/redo support.
- Real-time updates for collaborators.

### Line / Writing-Block Ownership
- Each line or writing block can be associated with its author.
- When a user starts editing a block, it can be locked to that user.
- Other collaborators can view the block but cannot edit or delete it while locked.
- Writers can continue working on other available blocks.
- Author attribution and editing history help track contributions.

> **Implementation note:** For reliable collaboration across different screen sizes, the editor should store uniquely identified paragraphs or writing blocks rather than relying only on visual line wrapping. A custom locking and permission layer can enforce block ownership.

### Book Publishing
- Books can remain private drafts while authors collaborate.
- Publishing requires a minimum of **5 pages**.
- A book can contain a maximum of **200 pages**.
- Validate page count before publishing.
- Published books appear in the public library with their title, cover, description, genre, and contributor credits.

### Public Book Library
- Browse and discover published books.
- View book details and contributor profiles.
- Like, favorite, and react to books.
- Search or filter books by title and genre.

## User Workflow

1. Sign up or log in.
2. Open the personal dashboard.
3. Create a book and collaborative story room.
4. Invite other authors.
5. Open the shared editor and write together in real time.
6. Organize the content into chapters and review the book.
7. Meet the 5–200 page publishing requirement.
8. Publish the book to the public library.
9. Readers can discover the book and react to it.

## Suggested Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript |
| UI | Tailwind CSS + shadcn/ui |
| Rich-text editor | Tiptap |
| Collaborative editing | Yjs + WebSocket provider |
| Backend | Node.js + Express |
| Authentication | JWT + refresh tokens |
| Database | MongoDB |
| Real-time events | Socket.IO / WebSockets |
| Book export | PDF and EPUB |
| Deployment | Vercel + Render / AWS |

## Core Data Models

- **Users** — account credentials, profile, author information.
- **Books** — title, description, cover, owner, status, and metadata.
- **Rooms** — book workspace, members, roles, and permissions.
- **Chapters** — book ID, chapter title, and order.
- **Writing Blocks** — unique block ID, text, author ID, lock owner, and timestamps.
- **Invitations** — invited user, room, and invitation status.
- **Reactions** — user, book, reaction type, and comments.
- **Collaboration Events** — edit activity, revisions, and audit history.

## Main Pages

- Login / Signup
- User Dashboard
- Create Book
- Story Rooms and Invitations
- Collaborative Book Editor
- Book Preview and Publishing
- Public Book Library
- Book Details and Author Profiles

## Development Roadmap

### Phase 1 — MVP
- User authentication
- Create books and story rooms
- Invite and manage collaborators
- Rich-text editor
- Real-time collaborative writing
- Writing-block ownership and locking
- Autosave
- Page-count validation and publishing
- Public library with basic reactions

### Phase 2 — Enhancements
- Version history and restore points
- Comments and suggestions
- PDF / EPUB export
- Advanced search and genre filters
- Notifications and contributor analytics
- Grammar and writing assistance

## Project Goal

Build a welcoming online space where people can write books together, contribute their own ideas, protect each author's writing from unwanted edits, and publish collaborative stories for readers.

## License

Choose and add a license (for example, MIT) before making the repository open source.



<p align="center">
  <strong>Every great story begins with an idea. OurStory helps bring those ideas to life — together.</strong>
</p>

