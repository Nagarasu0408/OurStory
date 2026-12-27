const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { validationResult } = require("express-validator");
const User = require("../models/User");
const { setAuthCookie, clearAuthCookie } = require("../utils/authCookie");

function getValidationMessage(req) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return null;
  return errors.array()[0].msg;
}

function createSessionToken(user) {
  return jwt.sign(
    { sub: user._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}

async function register(req, res, next) {
  try {
    const validationMessage = getValidationMessage(req);
    if (validationMessage) {
      return res.status(400).json({ success: false, message: validationMessage });
    }

    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({ name, email, passwordHash });
    const token = createSessionToken(user);

    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      message: "Your CoWrite account has been created.",
      user: user.toSafeObject()
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const validationMessage = getValidationMessage(req);
    if (validationMessage) {
      return res.status(400).json({ success: false, message: validationMessage });
    }

    const email = req.body.email.trim().toLowerCase();
    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
      return res.status(401).json({
        success: false,
        message: "Email or password is incorrect."
      });
    }

    const token = createSessionToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: "Welcome back.",
      user: user.toSafeObject()
    });
  } catch (error) {
    return next(error);
  }
}

async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user.toSafeObject()
  });
}

async function logout(_req, res) {
  clearAuthCookie(res);
  return res.status(200).json({
    success: true,
    message: "You have been logged out."
  });
}

module.exports = {
  register,
  login,
  getCurrentUser,
  logout
};
