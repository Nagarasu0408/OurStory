const mongoose = require("mongoose");
const id = (ref) => ({ type: mongoose.Schema.Types.ObjectId, ref, required: true });

const read = new mongoose.Schema(
  { book: id("Book"), user: id("User"), page: { type: Number, default: 1 }, rating: { type: Number, min: 1, max: 5 }, lastSeen: Date },
  { versionKey: false }
);
read.index({ book: 1, user: 1 }, { unique: true });

const comment = new mongoose.Schema(
  { book: id("Book"), user: id("User"), page: { type: Number, required: true, min: 1 }, text: { type: String, required: true, trim: true, maxlength: 1000 }, isPrivate: { type: Boolean, default: false } },
  { timestamps: true, versionKey: false }
);

module.exports = { BookRead: mongoose.model("BookRead", read), BookComment: mongoose.model("BookComment", comment) };
