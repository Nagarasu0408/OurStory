const express = require("express");
const { body } = require("express-validator");
const { requireAuth } = require("../middleware/auth.middleware");
const {
  createBook,
  getMyBooks,
  getBookById,
  updateBook,
  deleteBook
} = require("../controllers/book.controller");
const { BOOK_GENRES } = require("../models/Book");

const router = express.Router();

const titleValidator = body("title")
  .isString()
  .trim()
  .isLength({ min: 2, max: 120 })
  .withMessage("Book title must be between 2 and 120 characters.");

const descriptionValidator = body("description")
  .optional()
  .isString()
  .isLength({ max: 2000 })
  .withMessage("Description cannot exceed 2,000 characters.");

const genreValidator = body("genre")
  .optional()
  .isIn(BOOK_GENRES)
  .withMessage("Please select a supported book genre.");

const coverValidator = body("coverImageUrl")
  .optional({ values: "falsy" })
  .isURL({ protocols: ["https"], require_protocol: true })
  .withMessage("Cover image must be a valid HTTPS URL.");

router.use(requireAuth);

router.get("/", getMyBooks);

router.post(
  "/",
  [titleValidator, descriptionValidator, genreValidator, coverValidator],
  createBook
);

router.get("/:bookId", getBookById);

router.patch(
  "/:bookId",
  [titleValidator, descriptionValidator, genreValidator, coverValidator],
  updateBook
);

router.delete("/:bookId", deleteBook);

module.exports = router;
