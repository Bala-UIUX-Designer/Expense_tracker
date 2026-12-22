import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, minlength: 8 },
  googleSub: { type: String, sparse: true, unique: true },
  appleSub: { type: String, sparse: true, unique: true },
  photo: { type: String, maxlength: 800000 },
  categories: { type: [String], default: [] },
  customCategories: { type: [{ name: { type: String, trim: true, maxlength: 40 }, type: { type: String, enum: ["income", "expense"], default: "expense" }, icon: { type: String, maxlength: 8, default: "🏷️" } }], default: [] },
  accounts: { type: [String], default: ["Main account"] },
  theme: { type: String, enum: ["light", "dark"], default: "light" }
}, { timestamps: true });

export default mongoose.model("User", userSchema);
