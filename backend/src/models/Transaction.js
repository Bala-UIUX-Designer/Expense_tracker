import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  type: { type: String, enum: ["income", "expense"], required: true },
  amount: { type: Number, required: true, min: 0.01 },
  category: { type: String, required: true, trim: true, maxlength: 40 },
  subCategory: { type: String, trim: true, maxlength: 40, default: "" },
  categoryIcon: { type: String, trim: true, maxlength: 8, default: "🏷️" },
  account: { type: String, trim: true, maxlength: 60, default: "Main account" },
  method: { type: String, trim: true, maxlength: 40, default: "Cash" },
  note: { type: String, trim: true, maxlength: 160, default: "" },
  date: { type: Date, required: true }
}, { timestamps: true });

transactionSchema.index({ user: 1, date: -1 });
export default mongoose.model("Transaction", transactionSchema);
