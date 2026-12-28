const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const StoryRoom = require("../models/StoryRoom");
const WritingBlock = require("../models/WritingBlock");

function getRoomRole(room, userId) {
  const currentUserId = userId.toString();

  if (room.owner.toString() === currentUserId) {
    return "owner";
  }

  const member = room.members.find(
    (item) => item.user.toString() === currentUserId
  );

  return member ? member.role : (room.isPublic ? "writer" : null);
}

async function getAccessibleRoom(roomId, userId) {
  if (!mongoose.isValidObjectId(roomId)) return null;

  const room = await StoryRoom.findById(roomId);
  if (!room) return null;

  const role = getRoomRole(room, userId);
  if (!role) return null;

  return { room, role };
}

async function listWritingBlocks(req, res, next) {
  try {
    const access = await getAccessibleRoom(req.params.roomId, req.user._id);
    if (!access) {
      return res.status(404).json({
        success: false,
        message: "Story room not found, or you do not have access."
      });
    }

    const blocks = await WritingBlock.find({ room: access.room._id })
      .sort({ position: 1, createdAt: 1 })
      .populate("owner", "name email");

    return res.status(200).json({ success: true, data: blocks });
  } catch (error) {
    return next(error);
  }
}

async function createWritingBlock(req, res, next) {
  try {
    const access = await getAccessibleRoom(req.params.roomId, req.user._id);
    if (!access) {
      return res.status(404).json({
        success: false,
        message: "Story room not found, or you do not have access."
      });
    }

    if (access.role === "viewer") {
      return res.status(403).json({
        success: false,
        message: "Viewers cannot create writing blocks."
      });
    }

    const position = await WritingBlock.countDocuments({ room: access.room._id });
    const block = await WritingBlock.create({
      room: access.room._id,
      blockId: crypto.randomUUID(),
      owner: req.user._id,
      position: position + 1
    });

    const populatedBlock = await WritingBlock.findById(block._id)
      .populate("owner", "name email");

    return res.status(201).json({
      success: true,
      message: "Your writing block is ready.",
      data: populatedBlock
    });
  } catch (error) {
    return next(error);
  }
}

async function createWritingBlockToken(req, res, next) {
  try {
    const access = await getAccessibleRoom(req.params.roomId, req.user._id);
    if (!access) {
      return res.status(404).json({
        success: false,
        message: "Story room not found, or you do not have access."
      });
    }

    const block = await WritingBlock.findOne({
      room: access.room._id,
      blockId: req.params.blockId
    }).populate("owner", "name email");

    if (!block) {
      return res.status(404).json({
        success: false,
        message: "Writing block not found."
      });
    }

    const canEdit =
      access.role !== "viewer" &&
      block.owner._id.toString() === req.user._id.toString();

    const documentName = `${access.room._id.toString()}:${block.blockId}`;
    const token = jwt.sign(
      {
        sub: req.user._id.toString(),
        roomId: access.room._id.toString(),
        blockId: block.blockId,
        typ: "writing-block"
      },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    return res.status(200).json({
      success: true,
      data: {
        token,
        documentName,
        canEdit,
        ownerId: block.owner._id.toString(),
        ownerName: block.owner.name
      }
    });
  } catch (error) {
    return next(error);
  }
}

async function createManuscriptToken(req, res, next) {
  try {
    const access = await getAccessibleRoom(req.params.roomId, req.user._id);
    if (!access) {
      return res.status(404).json({ success: false, message: "Story room not found, or you do not have access." });
    }

    const roomId = access.room._id.toString();
    const token = jwt.sign(
      { sub: req.user._id.toString(), roomId, typ: "manuscript" },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    return res.status(200).json({
      success: true,
      data: { token, documentName: `${roomId}:manuscript`, canEdit: access.role !== "viewer" }
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createManuscriptToken,
  listWritingBlocks,
  createWritingBlock,
  createWritingBlockToken
};
