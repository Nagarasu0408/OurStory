const express = require("express");
const mongoose = require("mongoose");
const { requireAuth } = require("../middleware/auth.middleware");
const { BookRead, BookComment } = require("../models/Reading");
const PublishedBook = require("../models/PublishedBook");

const router = express.Router();
router.use(requireAuth);

const BOOK = { path: "book", select: "title description genre owner coverImageUrl", populate: { path: "owner", select: "name" } };

router.get("/", async (_req, res, next) => {
  try {
    const items = await PublishedBook.find().select("-content").sort({ updatedAt: -1 }).populate(BOOK);
    const reads = await BookRead.aggregate([{ $group: { _id: "$book", reads: { $sum: 1 }, rating: { $avg: "$rating" } } }]);
    const stats = new Map(reads.map((r) => [String(r._id), r]));
    const data = items.filter((item) => item.book).map((item) => {
      const found = stats.get(String(item.book._id));
      return { ...item.toObject(), reads: found?.reads ?? 0, rating: found?.rating ?? 0 };
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get("/:bookId", async (req, res, next) => {
  try {
    const item = mongoose.isValidObjectId(req.params.bookId)
      ? await PublishedBook.findOne({ book: req.params.bookId }).populate(BOOK)
      : null;
    if (!item || !item.book) return res.status(404).json({ success: false, message: "This book is not in the library." });
    return res.json({ success: true, data: item });
  } catch (error) {
    return next(error);
  }
});

// Everything below works only on published books.
router.use("/:bookId", async (req, res, next) => {
  const found = mongoose.isValidObjectId(req.params.bookId) && (await PublishedBook.exists({ book: req.params.bookId }).catch(next));
  return found ? next() : res.status(404).json({ success: false, message: "This book is not in the library." });
});

const handle = (fn) => (req, res, next) =>
  fn(req, req.params.bookId || req.baseUrl.split("/").pop())
    .then((data) => res.json({ success: true, data }))
    .catch((error) => (error.name === "ValidationError" || error.name === "CastError"
      ? res.status(400).json({ success: false, message: "That input is not valid." })
      : next(error)));

// Heartbeat from an open reader: records the read and returns live stats and comments.
router.post("/:bookId/ping", handle(async (req, book) => {
  const user = req.user._id;
  const mine = await BookRead.findOneAndUpdate(
    { book, user }, { $set: { page: req.body.page, lastSeen: new Date() } }, { upsert: true, new: true, runValidators: true }
  );
  const [all, comments] = await Promise.all([
    BookRead.find({ book }).select("rating lastSeen page user").populate("user", "name"),
    BookComment.find({ book, $or: [{ isPrivate: false }, { user }] }).sort({ createdAt: -1 }).limit(500).populate("user", "name")
  ]);
  const rated = all.filter((r) => r.rating);
  return {
    reads: all.length,
    rating: rated.length ? rated.reduce((sum, r) => sum + r.rating, 0) / rated.length : 0,
    ratings: rated.length,
    myRating: mine.rating ?? 0,
    readingNow: all.filter((r) => r.user && Date.now() - r.lastSeen < 15000).map((r) => ({ name: r.user.name, page: r.page })),
    comments: comments.filter((c) => c.user).map((c) => ({
      id: c._id, name: c.user.name, mine: c.user._id.equals(user), page: c.page, text: c.text, isPrivate: c.isPrivate
    }))
  };
}));

router.post("/:bookId/rate", handle((req, book) =>
  BookRead.findOneAndUpdate({ book, user: req.user._id }, { $set: { rating: req.body.stars } }, { upsert: true, runValidators: true })
));

router.post("/:bookId/comments", handle((req, book) =>
  BookComment.create({ book, user: req.user._id, page: req.body.page, text: req.body.text, isPrivate: req.body.isPrivate === true })
));

router.delete("/:bookId/comments/:commentId", handle((req, book) =>
  BookComment.deleteOne({ _id: req.params.commentId, book, user: req.user._id })
));

module.exports = router;
