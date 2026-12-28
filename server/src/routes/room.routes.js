const express = require("express");
const { requireAuth } = require("../middleware/auth.middleware");
const writingBlockController = require("../controllers/writingBlock.controller");
const {
  createRoom,
  getMyRooms,
  getPublicRooms,
  getRoomById,
  joinRoomByCode,
  addMemberByEmail,
  updateMemberRole,
  removeMember
} = require("../controllers/room.controller");

const router = express.Router();

router.use(requireAuth);

router.get("/", getMyRooms);
router.get("/public", getPublicRooms);
router.post("/", createRoom);
router.post("/join", joinRoomByCode);
router.get("/:roomId", getRoomById);
router.post("/:roomId/members", addMemberByEmail);
router.patch("/:roomId/members/:memberId", updateMemberRole);
router.delete("/:roomId/members/:memberId", removeMember);

router.get("/:roomId/blocks", writingBlockController.listWritingBlocks);
router.post("/:roomId/blocks", writingBlockController.createWritingBlock);
router.post("/:roomId/blocks/:blockId/token", writingBlockController.createWritingBlockToken);

router.post("/:roomId/document-token", writingBlockController.createManuscriptToken);

router.post("/:roomId/publish", require("../controllers/publish.controller").publishBook);

module.exports = router;
