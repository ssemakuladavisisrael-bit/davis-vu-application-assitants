import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const number = (value, fallback, min, max) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? Math.min(max, Math.max(min, parsed)) : fallback;
};
const list = (value, fallback) => value
  ? value.split(",").map(item => item.trim()).filter(Boolean)
  : fallback;

export const config = Object.freeze({
  port: number(process.env.PORT, 10000, 1, 65535),
  apiKey: process.env.AI_GEMINI_API_KEY || process.env.GEMINI_API_KEY || "",
  primaryModel: process.env.GEMINI_MODEL || "gemini-3.8-flash",
  fastModel: process.env.GEMINI_FAST_MODEL || "gemini-3.5-flash-lite",
  allowedOrigins: list(process.env.ALLOWED_ORIGINS || process.env.ALLOWED_ORIGIN,
    ["https://ssemakuladavisisrael-bit.github.io", "http://localhost:3000", "http://127.0.0.1:5500"]),
  maxBodyBytes: number(process.env.MAX_BODY_BYTES, 65536, 1024, 262144),
  maxMessages: number(process.env.MAX_MESSAGES, 30, 2, 60),
  maxMessageChars: number(process.env.MAX_MESSAGE_CHARS, 2000, 100, 8000),
  historyTurns: number(process.env.HISTORY_TURNS, 12, 2, 30),
  rateLimit: number(process.env.RATE_LIMIT_PER_MINUTE, 20, 1, 120),
  fastTimeoutMs: number(process.env.GEMINI_FAST_TIMEOUT_MS, 9000, 1000, 20000),
  primaryTimeoutMs: number(process.env.GEMINI_PRIMARY_TIMEOUT_MS, 16000, 1000, 30000),
  totalBudgetMs: number(process.env.AI_TOTAL_BUDGET_MS, 24000, 3000, 40000),
  maxOutputTokens: number(process.env.AI_MAX_OUTPUT_TOKENS, 1100, 200, 3000),
  knowledgeDir: process.env.KNOWLEDGE_DIR || path.join(here, "knowledge")
});
