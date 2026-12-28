const crypto = require("crypto");
const mongoose = require("mongoose");
const StoryRoom = require("../models/StoryRoom");
const { Book } = require("../models/Book");
const User = require("../models/User");

function isMember(room, userId) {
  return room.members.some((member) => member.user._id.toString() === userId.toString());
}

function hasRoomAccess(room, userId) {
  return room.owner._id.toString() === userId.toString() || isMember(room, userId) || room.isPublic === true;
}

async function makeUniqueRoomCode() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = crypto.randomBytes(4).toString("hex").toUpperCase();
    const existing = await StoryRoom.exists({ roomCode: code });
    if (!existing) return code;
  }
  throw new Error("Could not create a unique room code. Please try again.");
}

function populatedRoomQuery() {
  return [
    { path: "book", select: "title genre status coverImageUrl template" },
    { path: "owner", select: "name email avatar" },
    { path: "members.user", select: "name email avatar" }
  ];
}

async function createRoom(req, res, next) {
  try {
    const { bookId, name, isPublic = false } = req.body;

    if (!mongoose.isValidObjectId(bookId)) {
      return res.status(400).json({ success: false, message: "Choose a valid book." });
    }

    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Room name must be between 2 and 100 characters."
      });
    }

    const book = await Book.findOne({
      _id: bookId,
      owner: req.user._id,
      status: "draft"
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Draft book not found, or you do not own this book."
      });
    }

    const existingRoom = await StoryRoom.findOne({ book: book._id });
    if (existingRoom) {
      return res.status(409).json({
        success: false,
        message: "A story room already exists for this book."
      });
    }

    const roomCode = await makeUniqueRoomCode();
    const room = await StoryRoom.create({
      name: name.trim(),
      book: book._id,
      owner: req.user._id,
      roomCode,
      isPublic: Boolean(isPublic),
      members: []
    });

    const populatedRoom = await StoryRoom.findById(room._id).populate(populatedRoomQuery());

    return res.status(201).json({
      success: true,
      message: "Story room created successfully.",
      data: populatedRoom
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A room already exists for this book or the room code collided. Please retry."
      });
    }
    return next(error);
  }
}

async function getMyRooms(req, res, next) {
  try {
    const rooms = await StoryRoom.find({
      $or: [{ owner: req.user._id }, { "members.user": req.user._id }]
    })
      .sort({ updatedAt: -1 })
      .populate(populatedRoomQuery());

    return res.status(200).json({ success: true, data: rooms });
  } catch (error) {
    return next(error);
  }
}


async function getPublicRooms(req, res, next) {
  try {
    const rooms = await StoryRoom.find({ isPublic: true }).sort({ updatedAt: -1 }).limit(100).populate(populatedRoomQuery());
    return res.status(200).json({ success: true, data: rooms });
  } catch (error) { return next(error); }
}

async function getRoomById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.roomId)) {
      return res.status(400).json({ success: false, message: "Invalid room ID." });
    }

    const room = await StoryRoom.findById(req.params.roomId).populate(populatedRoomQuery());

    if (!room || !hasRoomAccess(room, req.user._id)) {
      return res.status(404).json({
        success: false,
        message: "Story room not found, or you do not have access."
      });
    }

    return res.status(200).json({ success: true, data: room });
  } catch (error) {
    return next(error);
  }
}

async function joinRoomByCode(req, res, next) {
  try {
    const roomCode = typeof req.body.roomCode === "string"
      ? req.body.roomCode.trim().toUpperCase()
      : "";

    if (!/^[A-F0-9]{8}$/.test(roomCode)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 8-character room code."
      });
    }

    const room = await StoryRoom.findOne({ roomCode });

    if (!room) {
      return res.status(404).json({ success: false, message: "No room was found with that code." });
    }

    if (room.owner.toString() === req.user._id.toString()) {
      return res.status(200).json({
        success: true,
        message: "You already own this story room.",
        data: { roomId: room._id }
      });
    }

    const alreadyJoined = room.members.some(
      (member) => member.user.toString() === req.user._id.toString()
    );

    if (alreadyJoined) {
      return res.status(200).json({
        success: true,
        message: "You have already joined this story room.",
        data: { roomId: room._id }
      });
    }

    room.members.push({ user: req.user._id, role: "writer" });
    await room.save();

    return res.status(200).json({
      success: true,
      message: "You joined the story room.",
      data: { roomId: room._id }
    });
  } catch (error) {
    return next(error);
  }
}

async function addMemberByEmail(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.roomId)) {
      return res.status(400).json({ success: false, message: "Invalid room ID." });
    }

    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }

    const room = await StoryRoom.findOne({ _id: req.params.roomId, owner: req.user._id });
    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Story room not found, or you are not its owner."
      });
    }

    const invitedUser = await User.findOne({ email });
    if (!invitedUser) {
      return res.status(404).json({
        success: false,
        message: "No CoWrite account exists with that email. Ask them to sign up first."
      });
    }

    if (invitedUser._id.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: "You are already the room owner." });
    }

    const alreadyMember = room.members.some(
      (member) => member.user.toString() === invitedUser._id.toString()
    );
    if (alreadyMember) {
      return res.status(409).json({ success: false, message: "This user is already in the room." });
    }

    room.members.push({ user: invitedUser._id, role: "writer" });
    await room.save();

    const populatedRoom = await StoryRoom.findById(room._id).populate(populatedRoomQuery());

    return res.status(200).json({
      success: true,
      message: `${invitedUser.name} has been added to the room as a writer.`,
      data: populatedRoom
    });
  } catch (error) {
    return next(error);
  }
}

async function updateMemberRole(req, res, next) {
  try {
    const { roomId, memberId } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(roomId) || !mongoose.isValidObjectId(memberId)) {
      return res.status(400).json({ success: false, message: "Invalid room or member ID." });
    }

    if (!["writer", "viewer"].includes(role)) {
      return res.status(400).json({ success: false, message: "Role must be writer or viewer." });
    }

    const room = await StoryRoom.findOne({ _id: roomId, owner: req.user._id });
    if (!room) {
      return res.status(404).json({
        success: false,
        message: "Story room not found, or you are not its owner."
      });
    }

    const member = room.members.find((item) => item.user.toString() === memberId);
    if (!member) {
      return res.status(404).json({ success: false, message: "Room member not found." });
    }

    member.role = role;
    await room.save();

    const populatedRoom = await StoryRoom.findById(room._id).populate(populatedRoomQuery());
    return res.status(200).json({
      success: true,
      message: "Member role updated.",
      data: populatedRoom
    });
  } catch (error) {
    return next(error);
  }
}

async function removeMember(req, res, next) {
  try {
    const { roomId, memberId } = req.params;

    if (!mongoose.isValidObjectId(roomId) || !mongoose.isValidObjectId(memberId)) {
      return res.status(400).json({ success: false, message: "Invalid room or member ID." });
    }

    const room = await StoryRoom.findById(roomId);
    if (!room) {
      return res.status(404).json({ success: false, message: "Story room not found." });
    }

    const isOwner = room.owner.toString() === req.user._id.toString();
    const isLeavingSelf = memberId === req.user._id.toString();

    if (!isOwner && !isLeavingSelf) {
      return res.status(403).json({
        success: false,
        message: "Only the room owner can remove other members."
      });
    }

    const memberIndex = room.members.findIndex((item) => item.user.toString() === memberId);
    if (memberIndex === -1) {
      return res.status(404).json({ success: false, message: "Room member not found." });
    }

    room.members.splice(memberIndex, 1);
    await room.save();

    return res.status(200).json({
      success: true,
      message: isLeavingSelf && !isOwner ? "You left the story room." : "Member removed from the room."
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createRoom,
  getMyRooms,
  getPublicRooms,
  getRoomById,
  joinRoomByCode,
  addMemberByEmail,
  updateMemberRole,
  removeMember
};
