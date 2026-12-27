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
