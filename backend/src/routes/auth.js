import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Transaction from "../models/Transaction.js";
import auth from "../middleware/auth.js";
import { createPublicKey, verify as verifySignature } from "node:crypto";

const router = Router();
const makeToken = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
const safeUser = (u) => ({ id: u._id, name: u.name, email: u.email, photo: u.photo || "", categories: u.customCategories?.length ? u.customCategories.map(({ name, type, parent, icon }) => ({ name, type, parent: parent || "", icon: icon || "🏷️" })) : (u.categories || []).map((name) => ({ name, type: "expense", parent: "", icon: "🏷️" })), accounts: u.accounts?.length ? u.accounts : ["Main account"], theme: u.theme || "light", currency: u.currency || "INR", language: u.language || "en" });

async function verifyGoogleCredential(idToken) {
  if (!process.env.GOOGLE_CLIENT_ID || typeof idToken !== "string") throw new Error("Google sign-in is not configured.");
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!response.ok) throw new Error("Google sign-in could not be verified.");
  const claims = await response.json();
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID || claims.iss !== "https://accounts.google.com" || claims.email_verified !== "true" || !claims.sub || !claims.email) throw new Error("Google sign-in could not be verified.");
  return { sub: claims.sub, email: claims.email.toLowerCase(), name: claims.name || claims.email.split("@")[0] };
}

async function verifyAppleCredential(idToken) {
  if (!process.env.APPLE_CLIENT_ID || typeof idToken !== "string") throw new Error("Apple sign-in is not configured.");
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Apple sign-in could not be verified.");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString());
  const jwksResponse = await fetch("https://appleid.apple.com/auth/keys");
  if (!jwksResponse.ok) throw new Error("Apple sign-in could not be verified.");
  const { keys } = await jwksResponse.json();
  const jwk = keys.find((key) => key.kid === header.kid && key.alg === "RS256");
  if (!jwk) throw new Error("Apple sign-in could not be verified.");
  const valid = verifySignature("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: "jwk" }), Buffer.from(parts[2], "base64url"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
  if (!valid || claims.iss !== "https://appleid.apple.com" || claims.aud !== process.env.APPLE_CLIENT_ID || claims.exp * 1000 <= Date.now() || !claims.sub || !claims.email || claims.email_verified !== "true") throw new Error("Apple sign-in could not be verified.");
  return { sub: claims.sub, email: claims.email.toLowerCase(), name: claims.email.split("@")[0] };
}

async function providerLogin(req, res, provider, verifyCredential) {
  try {
    const identity = await verifyCredential(req.body?.credential);
    let user = await User.findOne({ [`${provider}Sub`]: identity.sub });
    if (!user) {
      if (await User.exists({ email: identity.email })) return res.status(409).json({ message: "This email already has an account. Log in with that account first." });
      user = await User.create({ name: String(req.body?.name || identity.name).trim().slice(0, 60) || identity.name, email: identity.email, [`${provider}Sub`]: identity.sub });
    }
    return res.json({ token: makeToken(user._id), user: safeUser(user) });
  } catch (error) {
    const configError = error.message?.includes("not configured");
    return res.status(configError ? 503 : 401).json({ message: error.message || "Could not verify sign-in." });
  }
}

router.post("/google", (req, res) => providerLogin(req, res, "google", verifyGoogleCredential));
router.post("/apple", (req, res) => providerLogin(req, res, "apple", verifyAppleCredential));

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body || {};
    if (!name?.trim() || !email?.trim() || !password) return res.status(400).json({ message: "Name, email and password are required." });
    if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters." });
    const normalizedEmail = email.trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ message: "An account with this email already exists." });
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ name: name.trim(), email: normalizedEmail, password: hash });
    res.status(201).json({ token: makeToken(user._id), user: safeUser(user) });
  } catch (err) { res.status(500).json({ message: "Could not create account." }); }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const user = await User.findOne({ email: (email || "").trim().toLowerCase() });
    if (!user || !await bcrypt.compare(password || "", user.password)) return res.status(401).json({ message: "Incorrect email or password." });
    res.json({ token: makeToken(user._id), user: safeUser(user) });
  } catch { res.status(500).json({ message: "Could not log in." }); }
});

router.get("/me", auth, async (req, res) => {
  const user = await User.findById(req.userId).select("_id name email photo categories accounts theme currency language");
  if (!user) return res.status(404).json({ message: "Account not found." });
  res.json({ user: safeUser(user) });
});

router.put("/profile", auth, async (req, res) => {
  try {
    const { name, email, photo, theme, currency, language } = req.body || {};
    const updates = {};
    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim() || name.trim().length > 60) return res.status(400).json({ message: "Name must be 1 to 60 characters." });
      updates.name = name.trim();
    }
    if (email !== undefined) {
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return res.status(400).json({ message: "Enter a valid email address." });
      const normalizedEmail = email.trim().toLowerCase();
      if (await User.exists({ email: normalizedEmail, _id: { $ne: req.userId } })) return res.status(409).json({ message: "This email is already in use." });
      updates.email = normalizedEmail;
    }
    if (photo !== undefined) {
      if (photo && (typeof photo !== "string" || !/^data:image\/(png|jpeg|webp);base64,/.test(photo) || photo.length > 800000)) return res.status(400).json({ message: "Choose a PNG, JPG or WebP image under 550 KB." });
      updates.photo = photo;
    }
    if (theme !== undefined) {
      if (!["light", "dark"].includes(theme)) return res.status(400).json({ message: "Invalid theme." });
      updates.theme = theme;
    }
    if (currency !== undefined) {
      if (!["INR", "USD", "EUR", "GBP", "AED", "SGD"].includes(currency)) return res.status(400).json({ message: "Invalid currency." });
      updates.currency = currency;
    }
    if (language !== undefined) {
      if (!["en", "ta"].includes(language)) return res.status(400).json({ message: "Invalid language." });
      updates.language = language;
    }
    const user = await User.findByIdAndUpdate(req.userId, updates, { new: true, runValidators: true });
    if (!user) return res.status(404).json({ message: "Account not found." });
    res.json({ user: safeUser(user) });
  } catch { res.status(500).json({ message: "Could not update profile." }); }
});

router.put("/password", auth, async (req, res) => {
  try {
    const { currentPassword, newPassword, reset } = req.body || {};
    if (typeof newPassword !== "string" || newPassword.length < 8) return res.status(400).json({ message: "New password must be at least 8 characters." });
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });
    if (!reset && (!user.password || !await bcrypt.compare(currentPassword || "", user.password))) return res.status(401).json({ message: "Your current password is wrong. Please enter the correct current password or try Forgot password." });
    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();
    res.json({ message: "Password changed." });
  } catch { res.status(500).json({ message: "Could not change password." }); }
});

router.put("/categories", auth, async (req, res) => {
  try {
    const names = new Set();
    const customCategories = (Array.isArray(req.body?.categories) ? req.body.categories : []).map((item) => ({ name: String(typeof item === "string" ? item : item?.name || "").trim(), type: item?.type === "income" ? "income" : "expense", parent: String(typeof item === "object" ? item?.parent || "" : "").trim().slice(0, 40), icon: typeof item?.icon === "string" && [...item.icon].length <= 4 ? item.icon : "🏷️" })).filter(({ name }) => name && name.length <= 40 && !names.has(name.toLowerCase()) && names.add(name.toLowerCase())).slice(0, 80);
    const user = await User.findByIdAndUpdate(req.userId, { categories: customCategories.map((item) => item.name), customCategories }, { new: true });
    res.json({ user: safeUser(user) });
  } catch { res.status(500).json({ message: "Could not save categories." }); }
});

router.put("/accounts", auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const oldAccounts = user.accounts?.length ? [...user.accounts] : ["Main account"];
    const primaryAccount = oldAccounts[0];
    const { deleteAccount, renames = {} } = req.body || {};
    if (deleteAccount) {
      const target = String(deleteAccount).trim();
      if (target === primaryAccount) return res.status(400).json({ message: "The main account cannot be deleted." });
      if (!oldAccounts.includes(target)) return res.status(404).json({ message: "Account not found." });
      await Transaction.updateMany({ user: req.userId, account: target }, { $set: { account: primaryAccount } });
      user.accounts = oldAccounts.filter((name) => name !== target);
    } else {
      const accounts = [...new Set((Array.isArray(req.body?.accounts) ? req.body.accounts : []).map((x) => String(x).trim()).filter((x) => x && x.length <= 60))].slice(0, 40);
      if (!accounts.length) return res.status(400).json({ message: "Keep at least one account." });
      for (const [oldName, newNameValue] of Object.entries(renames)) {
        const newName = String(newNameValue).trim();
        if (!oldAccounts.includes(oldName) || !newName || newName.length > 60) return res.status(400).json({ message: "Enter a valid account name." });
        await Transaction.updateMany({ user: req.userId, account: oldName }, { $set: { account: newName } });
      }
      user.accounts = accounts;
    }
    await user.save();
    res.json({ user: safeUser(user) });
  } catch { res.status(500).json({ message: "Could not save accounts." }); }
});

export default router;
