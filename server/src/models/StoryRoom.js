const mongoose = require("mongoose");

const roomMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    role: {
      type: String,
      enum: ["writer", "viewer"],
      default: "writer"
    },
    joinedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const storyRoomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Book",
      required: true,
      unique: true
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true
    },
    isPublic: { type: Boolean, default: false, index: true },
    roomCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true
    },
    members: {
      type: [roomMemberSchema],
      default: []
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

storyRoomSchema.index({ owner: 1, updatedAt: -1 });
storyRoomSchema.index({ "members.user": 1, updatedAt: -1 });

module.exports = mongoose.model("StoryRoom", storyRoomSchema);
