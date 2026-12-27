const mongoose = require("mongoose");

const collaborativeDocumentSchema = new mongoose.Schema(
  {
    documentName: {
      type: String,
      required: true,
      unique: true,
      index: true
    },
    state: {
      type: Buffer,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

module.exports = mongoose.model("CollaborativeDocument", collaborativeDocumentSchema);
