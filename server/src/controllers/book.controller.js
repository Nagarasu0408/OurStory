const mongoose = require("mongoose");
const { validationResult } = require("express-validator");
const { Book } = require("../models/Book");

function getValidationMessage(req) {
  const errors = validationResult(req);
  return errors.isEmpty() ? null : errors.array()[0].msg;
}

function getEditableFields(body) {
  return {
    title: body.title.trim(),
    description: (body.description || "").trim(),
    genre: body.genre,
    coverImageUrl: (body.coverImageUrl || "").trim()
  };
}

async function createBook(req, res, next) {
  try {
    const validationMessage = getValidationMessage(req);
    if (validationMessage) {
      return res.status(400).json({ success: false, message: validationMessage });
    }

    const book = await Book.create({
      ...getEditableFields(req.body),
      template: req.body.template,
      owner: req.user._id,
      status: "draft"
    });

    return res.status(201).json({
      success: true,
      message: "Your book draft has been created.",
      data: book
    });
  } catch (error) {
    return next(error);
  }
}

async function getMyBooks(req, res, next) {
  try {
    const books = await Book.find({ owner: req.user._id }).sort({ updatedAt: -1 });
    return res.status(200).json({ success: true, data: books });
  } catch (error) {
    return next(error);
  }
}

async function getBookById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.bookId)) {
      return res.status(400).json({ success: false, message: "Invalid book ID." });
    }

    const book = await Book.findOne({
      _id: req.params.bookId,
      owner: req.user._id
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found, or you do not have access to it."
      });
    }

    return res.status(200).json({ success: true, data: book });
  } catch (error) {
    return next(error);
  }
}

async function updateBook(req, res, next) {
  try {
    const validationMessage = getValidationMessage(req);
    if (validationMessage) {
      return res.status(400).json({ success: false, message: validationMessage });
    }

    if (!mongoose.isValidObjectId(req.params.bookId)) {
      return res.status(400).json({ success: false, message: "Invalid book ID." });
    }

    const book = await Book.findOneAndUpdate(
      { _id: req.params.bookId, owner: req.user._id, status: "draft" },
      { $set: getEditableFields(req.body) },
      { new: true, runValidators: true }
    );

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Draft not found, or you do not have permission to edit it."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Book details updated.",
      data: book
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteBook(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.bookId)) {
      return res.status(400).json({ success: false, message: "Invalid book ID." });
    }

    const book = await Book.findOneAndDelete({
      _id: req.params.bookId,
      owner: req.user._id,
      status: "draft"
    });

    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Draft not found, or you do not have permission to delete it."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Book draft deleted."
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createBook,
  getMyBooks,
  getBookById,
  updateBook,
  deleteBook
};
