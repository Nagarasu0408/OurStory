const express = require("express");
const { body } = require("express-validator");
const {
  register,
  login,
  getCurrentUser,
  logout
} = require("../controllers/auth.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const router = express.Router();

const emailValidator = body("email")
  .trim()
  .isEmail()
  .withMessage("Enter a valid email address.")
  .normalizeEmail();

router.post(
  "/register",
  [
    body("name")
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage("Name must be between 2 and 50 characters."),
    emailValidator,
    body("password")
      .isString()
      .isLength({ min: 8, max: 72 })
      .withMessage("Password must be between 8 and 72 characters.")
  ],
  register
);

router.post(
  "/login",
  [
    emailValidator,
    body("password")
      .isString()
      .notEmpty()
      .withMessage("Password is required.")
  ],
  login
);

router.get("/me", requireAuth, getCurrentUser);
router.post("/logout", requireAuth, logout);

module.exports = router;
