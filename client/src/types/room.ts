import type { BookGenre } from "./book";

export type RoomUser = {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
};

export type RoomBook = {
  _id: string;
  title: string;
  genre: BookGenre;
  status: "draft" | "published";
  coverImageUrl?: string;
  template?: string;
};

export type RoomMember = {
  user: RoomUser;
  role: "writer" | "viewer";
  joinedAt: string;
};

export type StoryRoom = {
  _id: string;
  name: string;
  book: RoomBook;
  owner: RoomUser;
  roomCode: string;
  isPublic?: boolean;
  members: RoomMember[];
  createdAt: string;
  updatedAt: string;
};


export type WritingBlock = {
  _id: string;
  room: string;
  blockId: string;
  owner: RoomUser;
  position: number;
  createdAt: string;
  updatedAt: string;
};
