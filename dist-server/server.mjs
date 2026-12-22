// server.ts
import "dotenv/config";
import express from "express";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";
var app = express();
app.use(express.json({ limit: "256kb" }));
app.use((_req, res, next) => {
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  next();
});
var ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } }
});
var ENGLISH_TOPICS = [
  "space exploration and telescopes",
  "coastal lighthouses and maritime history",
  "mechanical watchmaking and precision gears",
  "coffee roasting and regional flavor notes",
  "alpine railways and mountain engineering",
  "ancient libraries and manuscript preservation",
  "urban cycling infrastructure",
  "deep ocean bioluminescence",
  "botanical gardens and seed banks",
  "bridge architecture and wind physics",
  "acoustic concert hall design",
  "renewable solar microgrids",
  "typography and printing press history",
  "high-speed photography of water droplets",
  "desert agriculture and drip irrigation",
  "aviation weather forecasting",
  "ceramic glazing and kiln chemistry",
  "migratory birds and magnetic navigation",
  "electric ferry transit systems",
  "volcanic islands and soil fertility",
  "chess endgame tactics and patience",
  "artisan woodworking and joinery",
  "digital cartography and satellite mapping",
  "classical radio broadcasting",
  "glacier meltwater and river ecosystems",
  "museum conservation and pigment analysis",
  "honeybee hive communication",
  "sustainable bamboo architecture",
  "lunar geology and basalt craters",
  "harbor logistics and container cranes"
];
var BANGLA_TOPICS = [
  "\u09AC\u09BE\u0982\u09B2\u09BE\u09A6\u09C7\u09B6\u09C7\u09B0 \u09A8\u09A6\u09C0 \u0993 \u09AC\u09B0\u09CD\u09B7\u09BE\u09B0 \u09B0\u09C2\u09AA",
  "\u09AC\u0987\u09AE\u09C7\u09B2\u09BE \u0993 \u09AA\u09BE\u09A0\u09BE\u09AD\u09CD\u09AF\u09BE\u09B8\u09C7\u09B0 \u0997\u09C1\u09B0\u09C1\u09A4\u09CD\u09AC",
  "\u09A8\u09CC\u0995\u09BE \u09AD\u09CD\u09B0\u09AE\u09A3 \u0993 \u0997\u09CD\u09B0\u09BE\u09AE\u09C0\u09A3 \u09B8\u0995\u09BE\u09B2",
  "\u09AC\u09BF\u099C\u09CD\u099E\u09BE\u09A8 \u0993 \u09AA\u09CD\u09B0\u09AF\u09C1\u0995\u09CD\u09A4\u09BF\u09B0 \u0985\u0997\u09CD\u09B0\u09AF\u09BE\u09A4\u09CD\u09B0\u09BE",
  "\u099A\u09BE \u09AC\u09BE\u0997\u09BE\u09A8\u09C7\u09B0 \u09AA\u09CD\u09B0\u0995\u09C3\u09A4\u09BF \u0993 \u09B6\u09CD\u09B0\u09AE\u099C\u09C0\u09AC\u09C0 \u09AE\u09BE\u09A8\u09C1\u09B7",
  "\u09B6\u09C0\u09A4\u09C7\u09B0 \u09B8\u0995\u09BE\u09B2 \u0993 \u0996\u09C7\u099C\u09C1\u09B0\u09C7\u09B0 \u09B0\u09B8",
  "\u09AE\u09B9\u09BE\u0995\u09BE\u09B6 \u0997\u09AC\u09C7\u09B7\u09A3\u09BE \u0993 \u0986\u09A7\u09C1\u09A8\u09BF\u0995 \u099C\u09CD\u09AF\u09CB\u09A4\u09BF\u09B0\u09CD\u09AC\u09BF\u099C\u09CD\u099E\u09BE\u09A8",
  "\u0995\u09C3\u09B7\u09BF \u0985\u09B0\u09CD\u09A5\u09A8\u09C0\u09A4\u09BF \u0993 \u0986\u09A7\u09C1\u09A8\u09BF\u0995 \u09B8\u09C7\u099A \u09AC\u09CD\u09AF\u09AC\u09B8\u09CD\u09A5\u09BE",
  "\u09AC\u09BE\u0982\u09B2\u09BE \u09B8\u09BE\u09B9\u09BF\u09A4\u09CD\u09AF \u0993 \u09B2\u09CB\u0995\u09B8\u0982\u0997\u09C0\u09A4\u09C7\u09B0 \u0990\u09A4\u09BF\u09B9\u09CD\u09AF",
  "\u09A8\u09AC\u09BE\u09AF\u09BC\u09A8\u09AF\u09CB\u0997\u09CD\u09AF \u09B8\u09CC\u09B0\u09B6\u0995\u09CD\u09A4\u09BF \u0993 \u09B8\u09AC\u09C1\u099C \u09AD\u09AC\u09BF\u09B7\u09CD\u09AF\u09CE",
  "\u09B8\u09C1\u09A8\u09CD\u09A6\u09B0\u09AC\u09A8\u09C7\u09B0 \u099C\u09C0\u09AC\u09AC\u09C8\u099A\u09BF\u09A4\u09CD\u09B0\u09CD\u09AF \u0993 \u09AE\u09CD\u09AF\u09BE\u09A8\u0997\u09CD\u09B0\u09CB\u09AD \u09AC\u09A8",
  "\u09B8\u09AE\u09C1\u09A6\u09CD\u09B0\u09AC\u09A8\u09CD\u09A6\u09B0 \u0993 \u0986\u09A8\u09CD\u09A4\u09B0\u09CD\u099C\u09BE\u09A4\u09BF\u0995 \u09AC\u09BE\u09A3\u09BF\u099C\u09CD\u09AF",
  "\u09A1\u09BF\u099C\u09BF\u099F\u09BE\u09B2 \u09B6\u09BF\u0995\u09CD\u09B7\u09BE \u0993 \u09A6\u0995\u09CD\u09B7\u09A4\u09BE \u0989\u09A8\u09CD\u09A8\u09AF\u09BC\u09A8",
  "\u09AA\u09BE\u09B9\u09BE\u09A1\u09BC\u09BF \u099C\u09A8\u09AA\u09A6 \u0993 \u09AE\u09C7\u0998\u09C7\u09B0 \u0996\u09C7\u09B2\u09BE",
  "\u0990\u09A4\u09BF\u09B9\u09CD\u09AF\u09AC\u09BE\u09B9\u09C0 \u09A4\u09BE\u0981\u09A4\u09B6\u09BF\u09B2\u09CD\u09AA \u0993 \u09A8\u0995\u09B6\u09BF\u0995\u09BE\u0981\u09A5\u09BE",
  "\u099C\u09B2\u09AC\u09BE\u09AF\u09BC\u09C1 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8 \u0993 \u09AA\u09B0\u09BF\u09AC\u09C7\u09B6 \u09B8\u09C1\u09B0\u0995\u09CD\u09B7\u09BE",
  "\u09B0\u09C7\u09B2 \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997 \u0993 \u0986\u09A7\u09C1\u09A8\u09BF\u0995 \u09B8\u09C7\u09A4\u09C1 \u09A8\u09BF\u09B0\u09CD\u09AE\u09BE\u09A3",
  "\u0995\u09CD\u09B0\u09C0\u09A1\u09BC\u09BE \u099A\u09B0\u09CD\u099A\u09BE \u0993 \u09A6\u09B2\u0997\u09A4 \u09A8\u09C7\u09A4\u09C3\u09A4\u09CD\u09AC",
  "\u09B8\u09CD\u09AC\u09BE\u09B8\u09CD\u09A5\u09CD\u09AF\u0995\u09B0 \u099C\u09C0\u09AC\u09A8\u09AF\u09BE\u09AA\u09A8 \u0993 \u09A8\u09BF\u09AF\u09BC\u09AE\u09BF\u09A4 \u09AC\u09CD\u09AF\u09BE\u09AF\u09BC\u09BE\u09AE",
  "\u09AA\u09CD\u09B0\u09BE\u099A\u09C0\u09A8 \u09B8\u09CD\u09A5\u09BE\u09AA\u09A4\u09CD\u09AF \u0993 \u09AA\u09CD\u09B0\u09A4\u09CD\u09A8\u09A4\u09BE\u09A4\u09CD\u09A4\u09CD\u09AC\u09BF\u0995 \u09A8\u09BF\u09A6\u09B0\u09CD\u09B6\u09A8",
  "\u0985\u09B0\u09CD\u09A5\u09A8\u09C8\u09A4\u09BF\u0995 \u09AA\u09B0\u09BF\u0995\u09B2\u09CD\u09AA\u09A8\u09BE \u0993 \u09B8\u099E\u09CD\u099A\u09AF\u09BC\u09C7\u09B0 \u0985\u09AD\u09CD\u09AF\u09BE\u09B8",
  "\u09B6\u09B9\u09B0\u09C7\u09B0 \u09AF\u09BE\u09A8\u099C\u099F \u09A8\u09BF\u09B0\u09B8\u09A8 \u0993 \u0997\u09A3\u09AA\u09B0\u09BF\u09AC\u09B9\u09A8",
  "\u09AA\u09BE\u0996\u09BF\u09B0 \u0985\u09AD\u09AF\u09BC\u09BE\u09B0\u09A3\u09CD\u09AF \u0993 \u098B\u09A4\u09C1 \u09AA\u09B0\u09BF\u09AC\u09B0\u09CD\u09A4\u09A8",
  "\u099A\u09BF\u0995\u09BF\u09CE\u09B8\u09BE \u09AC\u09BF\u099C\u09CD\u099E\u09BE\u09A8\u09C7\u09B0 \u0986\u09A7\u09C1\u09A8\u09BF\u0995 \u0989\u09A6\u09CD\u09AD\u09BE\u09AC\u09A8",
  "\u09B8\u09AE\u09AF\u09BC\u09BE\u09A8\u09C1\u09AC\u09B0\u09CD\u09A4\u09BF\u09A4\u09BE \u0993 \u0986\u09A4\u09CD\u09AE\u0989\u09A8\u09CD\u09A8\u09AF\u09BC\u09A8\u09C7\u09B0 \u0995\u09CC\u09B6\u09B2",
  "\u09AE\u09C3\u09CE\u09B6\u09BF\u09B2\u09CD\u09AA \u0993 \u0997\u09CD\u09B0\u09BE\u09AE\u09C0\u09A3 \u09AE\u09C7\u09B2\u09BE",
  "\u09A4\u09A5\u09CD\u09AF\u09AA\u09CD\u09B0\u09AF\u09C1\u0995\u09CD\u09A4\u09BF \u0996\u09BE\u09A4\u09C7 \u09A4\u09B0\u09C1\u09A3\u09A6\u09C7\u09B0 \u0985\u09AC\u09A6\u09BE\u09A8",
  "\u09AE\u09C1\u0995\u09CD\u09A4\u09BF\u09AF\u09C1\u09A6\u09CD\u09A7\u09C7\u09B0 \u0987\u09A4\u09BF\u09B9\u09BE\u09B8 \u0993 \u09AE\u09BE\u09A4\u09C3\u09AD\u09BE\u09B7\u09BE\u09B0 \u09AE\u09B0\u09CD\u09AF\u09BE\u09A6\u09BE",
  "\u0987-\u0995\u09AE\u09BE\u09B0\u09CD\u09B8 \u0993 \u0995\u09CD\u09B7\u09C1\u09A6\u09CD\u09B0 \u0989\u09A6\u09CD\u09AF\u09CB\u0995\u09CD\u09A4\u09BE",
  "\u0995\u09AB\u09BF \u0993 \u099A\u09BE\u09AF\u09BC\u09C7\u09B0 \u0986\u09A1\u09CD\u09A1\u09BE\u09AF\u09BC \u09B8\u09C3\u099C\u09A8\u09B6\u09C0\u09B2 \u09AD\u09BE\u09AC\u09A8\u09BE"
];
function pickTopic(mode, recentTopics) {
  const pool = mode === "english" ? ENGLISH_TOPICS : BANGLA_TOPICS;
  const recentSet = new Set(recentTopics.map((t) => t.toLowerCase().trim()));
  const fresh = pool.filter((t) => !recentSet.has(t.toLowerCase().trim()));
  const source = fresh.length > 0 ? fresh : pool;
  return source[Math.floor(Math.random() * source.length)];
}
function getWordTarget(durationSec, mode, difficulty) {
  const minutes = Math.max(1, Math.min(5, durationSec / 60));
  const baseWpm = mode === "english" ? difficulty === "easy" ? 68 : difficulty === "medium" ? 75 : 80 : difficulty === "easy" ? 42 : difficulty === "medium" ? 48 : 52;
  return Math.round(baseWpm * minutes);
}
function hashPassage(text) {
  return crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
}
function sanitizeText(raw) {
  return raw.replace(/\r\n/g, " ").replace(/[\n\t]+/g, " ").replace(/\s{2,}/g, " ").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").trim();
}
function extractJsonText(raw) {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}
function isRetryableError(err) {
  const msg = err instanceof Error ? err.message.toLowerCase() : "";
  return msg.includes("timed out") || msg.includes("timeout") || msg.includes("503") || msg.includes("504") || msg.includes("unavailable") || msg.includes("econnreset");
}
async function runJsonInteraction(params) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: "gemini-helium",
          input: params.input,
          system_instruction: params.system_instruction,
          generation_config: {
            thinking_level: "minimal"
          },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: params.schema
          }
        }),
        new Promise(
          (_, reject) => setTimeout(() => reject(new Error(params.timeoutMessage)), params.timeoutMs)
        )
      ]);
      const raw = extractJsonText(interaction.output_text);
      if (!raw) {
        throw new Error("Model returned an empty response.");
      }
      return JSON.parse(raw);
    } catch (err) {
      lastErr = err;
      if (attempt === 0 && isRetryableError(err)) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(params.timeoutMessage);
}
app.post("/api/passages/generate", async (req, res) => {
  try {
    const modeRaw = req.body?.mode;
    const diffRaw = req.body?.difficulty;
    const durationRaw = Number(req.body?.durationSec);
    const recentTopicsRaw = Array.isArray(req.body?.recentTopics) ? req.body.recentTopics : [];
    const mode = modeRaw === "bijoy52" || modeRaw === "unicode" ? modeRaw : "english";
    const difficulty = diffRaw === "easy" || diffRaw === "hard" ? diffRaw : "medium";
    const allowedDurations = [60, 120, 180, 300];
    const durationSec = allowedDurations.includes(durationRaw) ? durationRaw : 60;
    const recentTopics = recentTopicsRaw.slice(0, 15).map((t) => String(t).slice(0, 80));
    const topic = pickTopic(mode, recentTopics);
    const wordTarget = getWordTarget(durationSec, mode, difficulty);
    const nonce = crypto.randomBytes(4).toString("hex");
    let languageRule = "";
    if (mode === "english") {
      if (difficulty === "easy") {
        languageRule = [
          "Language: Natural English prose.",
          "Difficulty EASY: Use ONLY lowercase letters (a-z) and spaces with occasional single periods between simple short sentences.",
          "Do NOT include uppercase letters, numbers, quotation marks, semicolons, brackets, or hyphens.",
          "Keep vocabulary simple, everyday, and rhythmic for beginners."
        ].join(" ");
      } else if (difficulty === "medium") {
        languageRule = [
          "Language: Natural English prose.",
          "Difficulty MEDIUM: Use standard sentence capitalization, commas, periods, and occasional apostrophes or question marks.",
          "Avoid dense numbers or heavy symbol clutter. Use engaging, varied vocabulary."
        ].join(" ");
      } else {
        languageRule = [
          "Language: Challenging English editorial or technical prose.",
          `Difficulty VERY HARD: Deliberately mix UPPERCASE and lowercase words/acronyms (like HTML, UNESCO, ISO, Q4, CEO, GPS), include frequent exact numbers, years, percentages, decimals, and currencies (e.g. 2026, 48.5%, $1,250, 09:45, #42), and rich ASCII punctuation (", ', :, ;, (, ), -, ?, !, /, &).`,
          "Make it coherent, readable prose\u2014never random gibberish\u2014so a typist gets real practice on Shift, top-row digits, and symbols."
        ].join(" ");
      }
    } else {
      const modeName = mode === "bijoy52" ? "Bangla (standard Unicode script for Bijoy 52 keyboard layout practice)" : "Bangla Unicode";
      if (difficulty === "easy") {
        languageRule = [
          `Language: ${modeName}.`,
          "Difficulty EASY: Use ONLY very simple, common everyday Bangla words with minimal or NO complex conjuncts (\u09AF\u09C1\u0995\u09CD\u09A4\u09AC\u09B0\u09CD\u09A3 \u09AF\u09A5\u09BE\u09B8\u09AE\u09CD\u09AD\u09AC \u098F\u09A1\u09BC\u09BF\u09AF\u09BC\u09C7 \u099A\u09B2\u09C1\u09A8).",
          "Use only short sentences ending with dari (\u0964). Do NOT include English letters, numbers, brackets, or complex punctuation."
        ].join(" ");
      } else if (difficulty === "medium") {
        languageRule = [
          `Language: ${modeName}.`,
          "Difficulty MEDIUM: Use fluent, natural Bangla paragraphs with standard everyday conjuncts (\u09B8\u09BE\u09A7\u09BE\u09B0\u09A3 \u09AF\u09C1\u0995\u09CD\u09A4\u09AC\u09B0\u09CD\u09A3), commas (,), question marks (?), and dari (\u0964).",
          "Do NOT mix English letters. Keep rhythm smooth and engaging."
        ].join(" ");
      } else {
        languageRule = [
          `Language: ${modeName}.`,
          `Difficulty VERY HARD: Write formal, high-precision analytical Bangla prose rich in challenging conjuncts (\u09AF\u09C1\u0995\u09CD\u09A4\u09AC\u09B0\u09CD\u09A3 \u09AF\u09C7\u09AE\u09A8: \u0995\u09CD\u09B7, \u099C\u09CD\u099E, \u09A4\u09CD\u09B0, \u099E\u09CD\u099C, \u09A6\u09CD\u09A7, \u09B7\u09CD\u09A3, \u09B8\u09CD\u09A5, \u09AA\u09CD\u09B0, \u09B6\u09CD\u09B0, \u09A8\u09CD\u09A4\u09CD\u09B0, \u0995\u09CD\u09A4, \u09B8\u09CD\u09A4, \u09A4\u09CD\u09A4), Bangla digits (\u09E6, \u09E7, \u09E8, \u09E9, \u09EA, \u09EB, \u09EC, \u09ED, \u09EE, \u09EF for years, percentages, dates, quantities), and varied punctuation (\u0964 , ; : ( ) - ? ! " ' % /).`,
          "Do NOT insert English Latin letters so the user can type the entire passage smoothly inside Bangla mode without toggling OS keyboards."
        ].join(" ");
      }
    }
    const prompt = [
      `Generate a completely fresh, original typing-test passage on the topic: "${topic}".`,
      `Target length: approximately ${wordTarget} words (between ${Math.max(45, wordTarget - 18)} and ${wordTarget + 30} words).`,
      `Uniqueness seed: ${nonce}. Avoid clich\xE9s and avoid starting with generic greetings.`,
      `Previously used topics to avoid repeating: ${recentTopics.join(", ") || "none"}.`,
      languageRule,
      'Return pure JSON matching the schema. The "text" field must be a single continuous paragraph with single spaces between words and no markdown or line breaks.'
    ].join("\n");
    const parsed = await runJsonInteraction({
      input: prompt,
      system_instruction: "You are a precision typing-test passage author for English and Bangla (Bijoy 52 and Unicode). Strictly obey difficulty rules, script purity, punctuation requirements, and word count targets. Output valid JSON only.",
      schema: {
        type: "object",
        properties: {
          title: {
            type: "string",
            description: "Short 2 to 5 word title in the same language as the passage."
          },
          text: {
            type: "string",
            description: "Single continuous paragraph meeting the exact word count and difficulty constraints."
          },
          topicTag: {
            type: "string",
            description: "Brief topic label matching the prompt."
          }
        },
        required: ["title", "text", "topicTag"]
      },
      timeoutMs: 3e4,
      timeoutMessage: "Passage generation timed out. Please retry."
    });
    const cleanText = sanitizeText(String(parsed.text || ""));
    if (!cleanText || cleanText.length < 30) {
      throw new Error("Generated passage was unexpectedly empty.");
    }
    const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
    res.json({
      title: String(parsed.title || topic).slice(0, 120),
      text: cleanText,
      topicTag: String(parsed.topicTag || topic).slice(0, 80),
      wordCount,
      passageHash: hashPassage(cleanText),
      mode,
      difficulty,
      durationSec
    });
  } catch (err) {
    console.error("Passage generation failed:", err);
    const message = err instanceof Error ? err.message : "Failed to generate a fresh passage.";
    res.status(502).json({ error: message });
  }
});
app.post("/api/tips/refresh", async (req, res) => {
  try {
    const modeRaw = req.body?.mode;
    const langRaw = req.body?.uiLang;
    const mode = modeRaw === "bijoy52" || modeRaw === "unicode" ? modeRaw : "english";
    const uiLang = langRaw === "en" ? "en" : "bn";
    const avgWpm = Number.isFinite(Number(req.body?.avgWpm)) ? Math.max(0, Math.min(250, Math.round(Number(req.body.avgWpm)))) : 0;
    const avgAccuracy = Number.isFinite(Number(req.body?.avgAccuracy)) ? Math.max(0, Math.min(100, Math.round(Number(req.body.avgAccuracy)))) : 0;
    const weakKeys = Array.isArray(req.body?.weakKeys) ? req.body.weakKeys.slice(0, 8).map((k) => String(k).slice(0, 12)) : [];
    const recentTipTitles = Array.isArray(req.body?.recentTipTitles) ? req.body.recentTipTitles.slice(0, 12).map((t) => String(t).slice(0, 100)) : [];
    const nonce = crypto.randomBytes(4).toString("hex");
    const modeLabel = mode === "bijoy52" ? "Bijoy 52 Bangla touch typing (kar signs, g-hasanta conjuncts, Shift layer)" : mode === "unicode" ? "Bangla Unicode touch typing (phonetic/IME rhythm, conjuncts)" : "English touch typing (home row, Shift timing, numbers, punctuation)";
    const langDirective = uiLang === "bn" ? "Write title, category, advice, and targetMetric in concise Bangla (\u09AC\u09BE\u0982\u09B2\u09BE). Keep drillText in the selected typing mode script." : "Write title, category, advice, and targetMetric in concise English. Keep drillText in the selected typing mode script.";
    const prompt = [
      `Create 4 fresh typing-speed tips for: ${modeLabel}.`,
      `Stats: Avg WPM=${avgWpm || "new"}, Accuracy=${avgAccuracy || "new"}%, Weak keys=${weakKeys.join(", ") || "none"}.`,
      `Seed: ${nonce}. Avoid titles: ${recentTipTitles.slice(0, 6).join(" | ") || "none"}.`,
      langDirective,
      "Keep each advice strictly 1 to 2 short sentences and each drillText 4 to 6 words."
    ].join("\n");
    const parsed = await runJsonInteraction({
      input: prompt,
      system_instruction: "You are a concise touch-typing coach for English, Bijoy 52, and Bangla Unicode. Return valid JSON only.",
      schema: {
        type: "object",
        properties: {
          tips: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                category: { type: "string" },
                advice: { type: "string" },
                drillText: { type: "string" },
                targetMetric: { type: "string" }
              },
              required: ["title", "category", "advice", "drillText", "targetMetric"]
            }
          }
        },
        required: ["tips"]
      },
      timeoutMs: 3e4,
      timeoutMessage: "Tip generation timed out. Please retry."
    });
    const tips = Array.isArray(parsed.tips) ? parsed.tips.slice(0, 4).map((t, idx) => ({
      id: `${nonce}-${idx}`,
      title: String(t.title || "").slice(0, 120),
      category: String(t.category || "").slice(0, 40),
      advice: String(t.advice || "").slice(0, 400),
      drillText: sanitizeText(String(t.drillText || "")).slice(0, 180),
      targetMetric: String(t.targetMetric || "").slice(0, 40)
    })) : [];
    if (tips.length === 0) {
      throw new Error("No coaching tips were returned.");
    }
    res.json({ tips, generatedAt: (/* @__PURE__ */ new Date()).toISOString() });
  } catch (err) {
    console.error("Tip generation failed:", err);
    const message = err instanceof Error ? err.message : "Failed to refresh speed tips.";
    res.status(502).json({ error: message });
  }
});
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "API route not found." });
});
app.use((err, req, res, next) => {
  if (req.path.startsWith("/api")) {
    const status = typeof err?.status === "number" ? err.status : 400;
    const message = err instanceof Error ? err.message : "Invalid API request.";
    res.status(status).json({ error: message });
    return;
  }
  next(err);
});
async function startServer() {
  const port = Number(process.env.PORT || 3e3);
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }
  app.listen(port, "0.0.0.0", () => {
    console.log(`LipiType Studio server running on http://localhost:${port}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
