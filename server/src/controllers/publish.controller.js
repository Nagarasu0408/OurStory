const StoryRoom = require("../models/StoryRoom");
const PublishedBook = require("../models/PublishedBook");
const { Book } = require("../models/Book");

const PAGE_WORDS = 250;
const textOf = (node) => node.text ?? (node.content || []).map(textOf).join(node.type === "paragraph" || node.type === "heading" ? "" : " ");

async function publishBook(req, res, next) {
  try {
    const room = await StoryRoom.findOne({ _id: req.params.roomId, owner: req.user._id });
    if (!room) return res.status(403).json({ success: false, message: "Only the room owner can publish this book." });

    const { content } = req.body;
    if (content?.type !== "doc" || !Array.isArray(content.content)) {
      return res.status(400).json({ success: false, message: "There is nothing to publish." });
    }

    const words = textOf(content).split(/\s+/).filter(Boolean).length;
    const pages = Math.ceil(words / PAGE_WORDS);
    const min = Number(process.env.MIN_PUBLISH_PAGES ?? 5);
    if (pages < min || pages > 200) {
      return res.status(400).json({ success: false, message: `A book needs ${min} to 200 pages. This one has ${pages}.` });
    }

    const published = await PublishedBook.findOneAndUpdate(
      { book: room.book },
      { $set: { content, words }, $inc: { version: 1 } },
      { upsert: true, new: true }
    );
    await Book.findByIdAndUpdate(room.book, { status: "published" });
    return res.json({ success: true, data: { version: published.version } });
  } catch (error) {
    return next(error);
  }
}

module.exports = { publishBook };
