const mongoose = require("mongoose");

const writingBlockSchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "StoryRoom",
      required: true,
      index: true
    },
    blockId: {
      type: String,
      required: true,
      trim: true
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    position: {
      type: Number,
      required: true
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

writingBlockSchema.index({ room: 1, blockId: 1 }, { unique: true });
writingBlockSchema.index({ room: 1, createdAt: 1 });

module.exports = mongoose.model("WritingBlock", writingBlockSchema);
