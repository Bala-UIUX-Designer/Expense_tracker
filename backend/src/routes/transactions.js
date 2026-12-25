import { Router } from "express";
import mongoose from "mongoose";
import Transaction from "../models/Transaction.js";
import auth from "../middleware/auth.js";

const router = Router();
router.use(auth);

router.get("/", async (req, res) => {
  try {
    const { from, to, type, search } = req.query;
    const filter = { user: req.userId };
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(`${from}T00:00:00.000Z`);
      if (to) filter.date.$lte = new Date(`${to}T23:59:59.999Z`);
    }
    if (["income", "expense"].includes(type)) filter.type = type;
    if (search?.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [{ note: { $regex: safe, $options: "i" } }, { category: { $regex: safe, $options: "i" } }];
    }
    const items = await Transaction.find(filter).sort({ date: -1, createdAt: -1 }).limit(500);
    res.json({ transactions: items });
  } catch { res.status(500).json({ message: "Could not load transactions." }); }
});

router.post("/", async (req, res) => {
  try {
    const { type, amount, category, subCategory, categoryIcon, note, date, account, method } = req.body;
    const numericAmount = Number(amount);
    if (!["income", "expense"].includes(type) || !Number.isFinite(numericAmount) || numericAmount <= 0 || !category?.trim() || !date) {
      return res.status(400).json({ message: "Enter a valid type, amount, category and date." });
    }
    const item = await Transaction.create({ user: req.userId, type, amount: numericAmount, category: category.trim(), subCategory: String(subCategory || "").trim().slice(0,40), categoryIcon: categoryIcon || "🏷️", account: (account || "Main account").trim(), method: String(method || "Cash").trim().slice(0,40), note: (note || "").trim(), date: new Date(date) });
    res.status(201).json({ transaction: item });
  } catch { res.status(500).json({ message: "Could not save transaction." }); }
});

router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid transaction." });
    const { type, amount, category, subCategory, categoryIcon, note, date, account, method } = req.body;
    const numericAmount = Number(amount);
    if (!["income", "expense"].includes(type) || !Number.isFinite(numericAmount) || numericAmount <= 0 || !category?.trim() || !date) {
      return res.status(400).json({ message: "Enter a valid type, amount, category and date." });
    }
    const item = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { type, amount: numericAmount, category: category.trim(), subCategory: String(subCategory || "").trim().slice(0,40), categoryIcon: categoryIcon || "🏷️", account: (account || "Main account").trim(), method: String(method || "Cash").trim().slice(0,40), note: (note || "").trim(), date: new Date(date) },
      { new: true, runValidators: true }
    );
    if (!item) return res.status(404).json({ message: "Transaction not found." });
    res.json({ transaction: item });
  } catch { res.status(500).json({ message: "Could not update transaction." }); }
});

router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid transaction." });
    const item = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!item) return res.status(404).json({ message: "Transaction not found." });
    res.json({ message: "Transaction deleted." });
  } catch { res.status(500).json({ message: "Could not delete transaction." }); }
});

export default router;
