const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    book: { type: mongoose.Schema.Types.ObjectId, ref: "Book", required: true, unique: true },
    content: { type: mongoose.Schema.Types.Mixed, required: true },
    words: { type: Number, required: true },
    version: { type: Number, default: 0 }
  },
  { timestamps: true, versionKey: false, minimize: false }
);

module.exports = mongoose.model("PublishedBook", schema);
