import { Router } from "express";
import auth from "../middleware/auth.js";
import { pocketLedgerKnowledge } from "../knowledge.js";

const router = Router();
router.use(auth);
const requestCounts = new Map();

router.post("/chat", async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ message: "AI chat is not configured yet. Add GEMINI_API_KEY to backend/.env and restart the server." });
    const messages = Array.isArray(req.body?.messages) ? req.body.messages.slice(-12) : [];
    const valid = messages.filter(item => ["user", "assistant"].includes(item?.role) && typeof item.content === "string").map(item => ({ role: item.role, content: item.content.trim().slice(0, 1600) })).filter(item => item.content);
    if (!valid.length || valid.at(-1).role !== "user") return res.status(400).json({ message: "Send a chat message to continue." });
    const textLength = valid.reduce((sum, item) => sum + item.content.length, 0);
    if (textLength > 7000) return res.status(413).json({ message: "Please shorten the conversation and try again." });
    const now = Date.now(), previous = requestCounts.get(req.userId) || [];
    const recent = previous.filter(time => now - time < 60_000);
    if (recent.length >= 18) return res.status(429).json({ message: "You have sent several questions. Wait a minute and try again." });
    requestCounts.set(req.userId, [...recent, now]);

    const conversation = valid.map(item => `${item.role === "user" ? "User" : "Assistant"}: ${item.content}`).join("\n");
    const systemInstruction = `${pocketLedgerKnowledge}\n\nYou are Track Expense Help, a knowledge-base chatbot, not an agent. Answer questions about how to use Track Expense. Do not invoke or perform app actions. Keep the answer accurate and concise. If the guide does not cover a question, say you do not have that information.`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 35_000);
    let response;
    try {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({ model: process.env.GEMINI_MODEL || "gemini-2.5-flash", system_instruction: systemInstruction, input: conversation, store: false }),
        signal: controller.signal
      });
    } finally { clearTimeout(timer); }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error("Gemini knowledge-base request failed:", response.status, data.error?.message || "unknown error");
      return res.status(502).json({ message: "AI chat could not answer right now. Please try again." });
    }
    const reply = (data.steps || []).filter(step => step.type === "text").map(step => step.text || "").join("\n").trim() || data.output_text || "I could not form an answer from the Track Expense guide. Please try asking another way.";
    res.json({ reply: String(reply).slice(0, 5000) });
  } catch (error) {
    console.error("Knowledge-base chat failed:", error.name === "AbortError" ? "request timed out" : error.message);
    res.status(502).json({ message: "AI chat is temporarily unavailable. Please try again." });
  }
});

export default router;
