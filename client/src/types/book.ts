export const BOOK_GENRES = [
  "Adventure",
  "Fantasy",
  "Fiction",
  "Historical Fiction",
  "Horror",
  "Mystery",
  "Non-Fiction",
  "Poetry",
  "Romance",
  "Science Fiction",
  "Thriller",
  "Other"
] as const;

export type BookGenre = (typeof BOOK_GENRES)[number];

export type Book = {
  _id: string;
  title: string;
  description: string;
  genre: BookGenre;
  coverImageUrl: string;
  status: "draft" | "published";
  owner: string;
  createdAt: string;
  updatedAt: string;
};

export type BookInput = {
  title: string;
  description: string;
  genre: BookGenre;
  coverImageUrl: string;
};
