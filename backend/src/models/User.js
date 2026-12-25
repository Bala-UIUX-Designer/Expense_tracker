import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, minlength: 8 },
  googleSub: { type: String, sparse: true, unique: true },
  appleSub: { type: String, sparse: true, unique: true },
  photo: { type: String, maxlength: 800000 },
  categories: { type: [String], default: [] },
  customCategories: { type: [{ name: { type: String, trim: true, maxlength: 40 }, type: { type: String, enum: ["income", "expense"], default: "expense" }, parent: { type: String, trim: true, maxlength: 40, default: "" }, icon: { type: String, maxlength: 8, default: "🏷️" } }], default: [] },
  accounts: { type: [String], default: ["Main account"] },
  notes: { type: [{ title: { type: String, trim: true, maxlength: 80, default: "" }, body: { type: String, trim: true, required: true, maxlength: 2000 }, createdAt: { type: Date, default: Date.now }, updatedAt: { type: Date, default: Date.now } }], default: [] },
  theme: { type: String, enum: ["light", "dark"], default: "light" },
  currency: { type: String, enum: ["INR", "USD", "EUR", "GBP", "AED", "SGD"], default: "INR" },
  language: { type: String, enum: ["en", "ta"], default: "en" }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
