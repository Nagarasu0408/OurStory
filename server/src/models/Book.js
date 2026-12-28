const mongoose = require("mongoose");

const BOOK_GENRES = [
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
];

const bookSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Book title is required."],
      trim: true,
      minlength: 2,
      maxlength: 120
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: ""
    },
    genre: {
      type: String,
      enum: BOOK_GENRES,
      default: "Fiction"
    },
    coverImageUrl: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: ""
    },
    template: { type: String, enum: ["blank", "poem", "comic", "novel", "professional", "kids"], default: "blank" },
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft"
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

bookSchema.index({ owner: 1, updatedAt: -1 });

module.exports = {
  Book: mongoose.model("Book", bookSchema),
  BOOK_GENRES
};
