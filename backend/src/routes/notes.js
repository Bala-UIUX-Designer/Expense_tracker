import { Router } from "express";
import User from "../models/User.js";
import auth from "../middleware/auth.js";

const router = Router();

function validateNote(title, body) {
  if (typeof title !== "string" || title.trim().length > 80) return "Title must be 80 characters or less.";
  if (typeof body !== "string" || !body.trim() || body.trim().length > 2000) return "Note must contain 1 to 2000 characters.";
  return null;
}

router.get("/", auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("notes");
    if (!user) return res.status(404).json({ message: "Account not found." });
    const notes = [...user.notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    return res.json({ notes });
  } catch {
    return res.status(500).json({ message: "Could not load notes." });
  }
});

router.post("/", auth, async (req, res) => {
  try {
    const title = typeof req.body?.title === "string" ? req.body.title : "";
    const body = req.body?.body;
    const error = validateNote(title, body);
    if (error) return res.status(400).json({ message: error });
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });
    user.notes.unshift({ title: title.trim(), body: body.trim() });
    await user.save();
    return res.status(201).json({ note: user.notes[0] });
  } catch {
    return res.status(500).json({ message: "Could not save note." });
  }
});

router.put("/:id", auth, async (req, res) => {
  try {
    const title = typeof req.body?.title === "string" ? req.body.title : "";
    const body = req.body?.body;
    const error = validateNote(title, body);
    if (error) return res.status(400).json({ message: error });
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const note = user.notes.id(req.params.id);
    if (!note) return res.status(404).json({ message: "Note not found." });
    note.title = title.trim();
    note.body = body.trim();
    note.updatedAt = new Date();
    await user.save();
    return res.json({ note });
  } catch {
    return res.status(500).json({ message: "Could not update note." });
  }
});

router.delete("/:id", auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "Account not found." });
    const note = user.notes.id(req.params.id);
    if (!note) return res.status(404).json({ message: "Note not found." });
    note.deleteOne();
    await user.save();
    return res.json({ notes: user.notes });
  } catch {
    return res.status(500).json({ message: "Could not delete note." });
  }
});

export default router;
