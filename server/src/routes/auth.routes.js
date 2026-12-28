const express = require("express");
const { body, validationResult } = require("express-validator");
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
router.patch(
  "/me",
  requireAuth,
  [
    body("name").trim().isLength({ min: 2, max: 50 }).withMessage("Name must be between 2 and 50 characters."),
    body("bio").isString().isLength({ max: 300 }).withMessage("Bio can be up to 300 characters."),
    body("avatar").isString().isLength({ max: 80000 }).matches(/^(data:image\/jpeg;base64,[A-Za-z0-9+/=]+)?$/).withMessage("That picture is not valid.")
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });
      const { name, bio, avatar } = req.body;
      Object.assign(req.user, { name, bio, avatar });
      await req.user.save();
      return res.json({ success: true, user: req.user.toSafeObject() });
    } catch (error) {
      return next(error);
    }
  }
);
router.post("/logout", requireAuth, logout);

module.exports = router;
