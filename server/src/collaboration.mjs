import "dotenv/config";
import { Server } from "@hocuspocus/server";
import * as Y from "yjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import connectDatabase from "./config/db.js";
import StoryRoom from "./models/StoryRoom.js";
import WritingBlock from "./models/WritingBlock.js";
import CollaborativeDocument from "./models/CollaborativeDocument.js";
import { assertOwnLinesOnly, FIELD } from "./ownership.mjs";

const PORT = Number(process.env.COLLAB_PORT) || 1234;
const ADDRESS = process.env.COLLAB_HOST || "0.0.0.0";

function getRoomRole(room, userId) {
  const id = userId.toString();

  if (room.owner.toString() === id) return "owner";

  const member = room.members.find((item) => item.user.toString() === id);
  return member ? member.role : (room.isPublic ? "writer" : null);
}

async function authenticateWritingBlock({ token, documentName, connectionConfig, requestHeaders }) {
  if (!token || !process.env.JWT_SECRET) {
    throw new Error("Missing collaboration authentication.");
  }

  const origin = requestHeaders.get("origin");
  const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";

  if (origin && origin !== allowedOrigin) {
    throw new Error("Origin is not allowed.");
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new Error("Collaboration token is invalid or expired.");
  }

  if (payload.typ !== "manuscript" || documentName !== `${payload.roomId}:manuscript`) {
    throw new Error("You are not authorized to open this manuscript.");
  }

  const room = await StoryRoom.findById(payload.roomId);
  if (!room) throw new Error("Story room no longer exists.");

  const role = getRoomRole(room, payload.sub);
  if (!role) throw new Error("You are no longer a member of this story room.");

  connectionConfig.readOnly = role === "viewer";
  return { userId: payload.sub, roomId: payload.roomId, isOwner: role === "owner" };
}

// First open of a manuscript: carry over the text written in the old blocks.
async function importOldBlocks(documentName, target) {
  const roomId = documentName.split(":")[0];
  const blocks = await WritingBlock.find({ room: roomId }).sort({ position: 1, createdAt: 1 });

  for (const block of blocks) {
    const old = await CollaborativeDocument.findOne({ documentName: `${roomId}:${block.blockId}` });
    if (!old?.state) continue;
    const source = new Y.Doc();
    Y.applyUpdate(source, new Uint8Array(old.state));
    const copies = source.getXmlFragment(FIELD).toArray().map((node) => node.clone());
    const fragment = target.getXmlFragment(FIELD);
    fragment.push(copies);
    copies.forEach((node) => node.setAttribute("authorId", block.owner.toString()));
  }
}

async function startCollaborationServer() {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI is required for collaborative document persistence.");
  }

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("Set JWT_SECRET to a random secret of at least 32 characters.");
  }

  await connectDatabase();

  const hocuspocus = new Server({
    name: "CoWrite collaboration server",
    address: ADDRESS,
    port: PORT,
    debounce: 2000,
    maxDebounce: 10000,
    quiet: false,

    async onAuthenticate(data) {
      return authenticateWritingBlock(data);
    },

    // Sync types 1 and 2 carry document changes.
    async beforeSync({ type, payload, document, context }) {
      // The book owner may edit every line.
      if (!context.isOwner && (type === 1 || type === 2)) assertOwnLinesOnly(document, payload, context.userId);
    },

    async onLoadDocument({ documentName }) {
      const saved = await CollaborativeDocument.findOne({ documentName });
      const document = new Y.Doc();

      if (saved?.state) {
        Y.applyUpdate(document, new Uint8Array(saved.state));
      } else {
        await importOldBlocks(documentName, document);
      }

      return document;
    },

    async onStoreDocument({ documentName, document }) {
      const state = Buffer.from(Y.encodeStateAsUpdate(document));

      await CollaborativeDocument.findOneAndUpdate(
        { documentName },
        { $set: { state } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
  });

  await hocuspocus.listen();
  console.log(`CoWrite collaboration WebSocket listening on ws://localhost:${PORT}`);
}

startCollaborationServer().catch((error) => {
  console.error("Collaboration server startup failed:", error);
  process.exit(1);
});
