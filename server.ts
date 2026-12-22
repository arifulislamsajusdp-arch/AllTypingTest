import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

const app = express();
app.use(express.json({ limit: '256kb' }));
app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

type TypingMode = 'english' | 'bijoy52' | 'unicode';
type Difficulty = 'easy' | 'medium' | 'hard';
type UiLang = 'bn' | 'en';

const ENGLISH_TOPICS = [
  'space exploration and telescopes',
  'coastal lighthouses and maritime history',
  'mechanical watchmaking and precision gears',
  'coffee roasting and regional flavor notes',
  'alpine railways and mountain engineering',
  'ancient libraries and manuscript preservation',
  'urban cycling infrastructure',
  'deep ocean bioluminescence',
  'botanical gardens and seed banks',
  'bridge architecture and wind physics',
  'acoustic concert hall design',
  'renewable solar microgrids',
  'typography and printing press history',
  'high-speed photography of water droplets',
  'desert agriculture and drip irrigation',
  'aviation weather forecasting',
  'ceramic glazing and kiln chemistry',
  'migratory birds and magnetic navigation',
  'electric ferry transit systems',
  'volcanic islands and soil fertility',
  'chess endgame tactics and patience',
  'artisan woodworking and joinery',
  'digital cartography and satellite mapping',
  'classical radio broadcasting',
  'glacier meltwater and river ecosystems',
  'museum conservation and pigment analysis',
  'honeybee hive communication',
  'sustainable bamboo architecture',
  'lunar geology and basalt craters',
  'harbor logistics and container cranes',
];

const BANGLA_TOPICS = [
  'বাংলাদেশের নদী ও বর্ষার রূপ',
  'বইমেলা ও পাঠাভ্যাসের গুরুত্ব',
  'নৌকা ভ্রমণ ও গ্রামীণ সকাল',
  'বিজ্ঞান ও প্রযুক্তির অগ্রযাত্রা',
  'চা বাগানের প্রকৃতি ও শ্রমজীবী মানুষ',
  'শীতের সকাল ও খেজুরের রস',
  'মহাকাশ গবেষণা ও আধুনিক জ্যোতির্বিজ্ঞান',
  'কৃষি অর্থনীতি ও আধুনিক সেচ ব্যবস্থা',
  'বাংলা সাহিত্য ও লোকসংগীতের ঐতিহ্য',
  'নবায়নযোগ্য সৌরশক্তি ও সবুজ ভবিষ্যৎ',
  'সুন্দরবনের জীববৈচিত্র্য ও ম্যানগ্রোভ বন',
  'সমুদ্রবন্দর ও আন্তর্জাতিক বাণিজ্য',
  'ডিজিটাল শিক্ষা ও দক্ষতা উন্নয়ন',
  'পাহাড়ি জনপদ ও মেঘের খেলা',
  'ঐতিহ্যবাহী তাঁতশিল্প ও নকশিকাঁথা',
  'জলবায়ু পরিবর্তন ও পরিবেশ সুরক্ষা',
  'রেল যোগাযোগ ও আধুনিক সেতু নির্মাণ',
  'ক্রীড়া চর্চা ও দলগত নেতৃত্ব',
  'স্বাস্থ্যকর জীবনযাপন ও নিয়মিত ব্যায়াম',
  'প্রাচীন স্থাপত্য ও প্রত্নতাত্ত্বিক নিদর্শন',
  'অর্থনৈতিক পরিকল্পনা ও সঞ্চয়ের অভ্যাস',
  'শহরের যানজট নিরসন ও গণপরিবহন',
  'পাখির অভয়ারণ্য ও ঋতু পরিবর্তন',
  'চিকিৎসা বিজ্ঞানের আধুনিক উদ্ভাবন',
  'সময়ানুবর্তিতা ও আত্মউন্নয়নের কৌশল',
  'মৃৎশিল্প ও গ্রামীণ মেলা',
  'তথ্যপ্রযুক্তি খাতে তরুণদের অবদান',
  'মুক্তিযুদ্ধের ইতিহাস ও মাতৃভাষার মর্যাদা',
  'ই-কমার্স ও ক্ষুদ্র উদ্যোক্তা',
  'কফি ও চায়ের আড্ডায় সৃজনশীল ভাবনা',
];

function pickTopic(mode: TypingMode, recentTopics: string[]): string {
  const pool = mode === 'english' ? ENGLISH_TOPICS : BANGLA_TOPICS;
  const recentSet = new Set(recentTopics.map((t) => t.toLowerCase().trim()));
  const fresh = pool.filter((t) => !recentSet.has(t.toLowerCase().trim()));
  const source = fresh.length > 0 ? fresh : pool;
  return source[Math.floor(Math.random() * source.length)];
}

function getWordTarget(durationSec: number, mode: TypingMode, difficulty: Difficulty): number {
  const minutes = Math.max(1, Math.min(5, durationSec / 60));
  const baseWpm = mode === 'english'
    ? difficulty === 'easy' ? 68 : difficulty === 'medium' ? 75 : 80
    : difficulty === 'easy' ? 42 : difficulty === 'medium' ? 48 : 52;
  return Math.round(baseWpm * minutes);
}

function hashPassage(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 16);
}

function sanitizeText(raw: string): string {
  return raw
    .replace(/\r\n/g, ' ')
    .replace(/[\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, '-')
    .trim();
}

function extractJsonText(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
  }
  return trimmed;
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return (
    msg.includes('timed out') ||
    msg.includes('timeout') ||
    msg.includes('503') ||
    msg.includes('504') ||
    msg.includes('unavailable') ||
    msg.includes('econnreset')
  );
}

async function runJsonInteraction(params: {
  input: string;
  system_instruction: string;
  schema: Record<string, unknown>;
  timeoutMs: number;
  timeoutMessage: string;
}): Promise<Record<string, unknown>> {
  // gemini-3.5-flash-lite with minimal thinking completes Bangla & English JSON reliably in ~5-8s
  // without the intermittent 25s+ stalls observed on gemini-helium.
  const models = ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite'];
  let lastErr: unknown;

  for (let attempt = 0; attempt < models.length; attempt += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const interaction = await Promise.race([
        ai.interactions.create({
          model: models[attempt],
          input: params.input,
          system_instruction: params.system_instruction,
          generation_config: {
            thinking_level: 'minimal',
          },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: params.schema,
          },
        }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(params.timeoutMessage)), params.timeoutMs);
        }),
      ]);

      const raw = extractJsonText(interaction.output_text);
      if (!raw) {
        throw new Error('Model returned an empty response.');
      }
      return JSON.parse(raw) as Record<string, unknown>;
    } catch (err) {
      lastErr = err;
      if (attempt < models.length - 1 && isRetryableError(err)) {
        continue;
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(params.timeoutMessage);
}

app.post('/api/passages/generate', async (req, res) => {
  try {
    const modeRaw = req.body?.mode;
    const diffRaw = req.body?.difficulty;
    const durationRaw = Number(req.body?.durationSec);
    const recentTopicsRaw = Array.isArray(req.body?.recentTopics) ? req.body.recentTopics : [];

    const mode: TypingMode = modeRaw === 'bijoy52' || modeRaw === 'unicode' ? modeRaw : 'english';
    const difficulty: Difficulty = diffRaw === 'easy' || diffRaw === 'hard' ? diffRaw : 'medium';
    const allowedDurations = [60, 120, 180, 300];
    const durationSec = allowedDurations.includes(durationRaw) ? durationRaw : 60;
    const recentTopics = recentTopicsRaw.slice(0, 15).map((t: unknown) => String(t).slice(0, 80));

    const topic = pickTopic(mode, recentTopics);
    const wordTarget = getWordTarget(durationSec, mode, difficulty);
    const nonce = crypto.randomBytes(4).toString('hex');

    let languageRule = '';
    if (mode === 'english') {
      if (difficulty === 'easy') {
        languageRule = [
          'Language: Natural English prose.',
          'Difficulty EASY: Use ONLY lowercase letters (a-z) and spaces with occasional single periods between simple short sentences.',
          'Do NOT include uppercase letters, numbers, quotation marks, semicolons, brackets, or hyphens.',
          'Keep vocabulary simple, everyday, and rhythmic for beginners.',
        ].join(' ');
      } else if (difficulty === 'medium') {
        languageRule = [
          'Language: Natural English prose.',
          'Difficulty MEDIUM: Use standard sentence capitalization, commas, periods, and occasional apostrophes or question marks.',
          'Avoid dense numbers or heavy symbol clutter. Use engaging, varied vocabulary.',
        ].join(' ');
      } else {
        languageRule = [
          'Language: Challenging English editorial or technical prose.',
          'Difficulty VERY HARD: Deliberately mix UPPERCASE and lowercase words/acronyms (like HTML, UNESCO, ISO, Q4, CEO, GPS), include frequent exact numbers, years, percentages, decimals, and currencies (e.g. 2026, 48.5%, $1,250, 09:45, #42), and rich ASCII punctuation (", \', :, ;, (, ), -, ?, !, /, &).',
          'Make it coherent, readable prose—never random gibberish—so a typist gets real practice on Shift, top-row digits, and symbols.',
        ].join(' ');
      }
    } else {
      const modeName = mode === 'bijoy52' ? 'Bangla (standard Unicode script for Bijoy 52 keyboard layout practice)' : 'Bangla Unicode';
      if (difficulty === 'easy') {
        languageRule = [
          `Language: ${modeName}.`,
          'Difficulty EASY: Use ONLY very simple, common everyday Bangla words with minimal or NO complex conjuncts (যুক্তবর্ণ যথাসম্ভব এড়িয়ে চলুন).',
          'Use only short sentences ending with dari (।). Do NOT include English letters, numbers, brackets, or complex punctuation.',
        ].join(' ');
      } else if (difficulty === 'medium') {
        languageRule = [
          `Language: ${modeName}.`,
          'Difficulty MEDIUM: Use fluent, natural Bangla paragraphs with standard everyday conjuncts (সাধারণ যুক্তবর্ণ), commas (,), question marks (?), and dari (।).',
          'Do NOT mix English letters. Keep rhythm smooth and engaging.',
        ].join(' ');
      } else {
        languageRule = [
          `Language: ${modeName}.`,
          'Difficulty VERY HARD: Write formal, high-precision analytical Bangla prose rich in challenging conjuncts (যুক্তবর্ণ যেমন: ক্ষ, জ্ঞ, ত্র, ঞ্জ, দ্ধ, ষ্ণ, স্থ, প্র, শ্র, ন্ত্র, ক্ত, স্ত, ত্ত), Bangla digits (০, ১, ২, ৩, ৪, ৫, ৬, ৭, ৮, ৯ for years, percentages, dates, quantities), and varied punctuation (। , ; : ( ) - ? ! " \' % /).',
          'Do NOT insert English Latin letters so the user can type the entire passage smoothly inside Bangla mode without toggling OS keyboards.',
        ].join(' ');
      }
    }

    const prompt = [
      `Generate a completely fresh, original typing-test passage on the topic: "${topic}".`,
      `Target length: approximately ${wordTarget} words (between ${Math.max(45, wordTarget - 18)} and ${wordTarget + 30} words).`,
      `Uniqueness seed: ${nonce}. Avoid clichés and avoid starting with generic greetings.`,
      `Previously used topics to avoid repeating: ${recentTopics.join(', ') || 'none'}.`,
      languageRule,
      'Return pure JSON matching the schema. The "text" field must be a single continuous paragraph with single spaces between words and no markdown or line breaks.',
    ].join('\n');

    const parsed = await runJsonInteraction({
      input: prompt,
      system_instruction:
        'You are a precision typing-test passage author for English and Bangla (Bijoy 52 and Unicode). Strictly obey difficulty rules, script purity, punctuation requirements, and word count targets. Output valid JSON only.',
      schema: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short 2 to 5 word title in the same language as the passage.',
          },
          text: {
            type: 'string',
            description: 'Single continuous paragraph meeting the exact word count and difficulty constraints.',
          },
          topicTag: {
            type: 'string',
            description: 'Brief topic label matching the prompt.',
          },
        },
        required: ['title', 'text', 'topicTag'],
      },
      timeoutMs: 30000,
      timeoutMessage: 'Passage generation timed out. Please retry.',
    });

    const cleanText = sanitizeText(String(parsed.text || ''));
    if (!cleanText || cleanText.length < 30) {
      throw new Error('Generated passage was unexpectedly empty.');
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
      durationSec,
    });
  } catch (err) {
    console.error('Passage generation failed:', err);
    const message = err instanceof Error ? err.message : 'Failed to generate a fresh passage.';
    res.status(502).json({ error: message });
  }
});

app.post('/api/tips/refresh', async (req, res) => {
  try {
    const modeRaw = req.body?.mode;
    const langRaw = req.body?.uiLang;
    const mode: TypingMode = modeRaw === 'bijoy52' || modeRaw === 'unicode' ? modeRaw : 'english';
    const uiLang: UiLang = langRaw === 'en' ? 'en' : 'bn';
    const avgWpm = Number.isFinite(Number(req.body?.avgWpm)) ? Math.max(0, Math.min(250, Math.round(Number(req.body.avgWpm)))) : 0;
    const avgAccuracy = Number.isFinite(Number(req.body?.avgAccuracy)) ? Math.max(0, Math.min(100, Math.round(Number(req.body.avgAccuracy)))) : 0;
    const weakKeys = Array.isArray(req.body?.weakKeys)
      ? req.body.weakKeys.slice(0, 8).map((k: unknown) => String(k).slice(0, 12))
      : [];
    const recentTipTitles = Array.isArray(req.body?.recentTipTitles)
      ? req.body.recentTipTitles.slice(0, 12).map((t: unknown) => String(t).slice(0, 100))
      : [];

    const nonce = crypto.randomBytes(4).toString('hex');
    const modeLabel = mode === 'bijoy52'
      ? 'Bijoy 52 Bangla touch typing (kar signs, g-hasanta conjuncts, Shift layer)'
      : mode === 'unicode'
        ? 'Bangla Unicode touch typing (phonetic/IME rhythm, conjuncts)'
        : 'English touch typing (home row, Shift timing, numbers, punctuation)';

    const langDirective = uiLang === 'bn'
      ? 'Write title, category, advice, and targetMetric in concise Bangla (বাংলা). Keep drillText in the selected typing mode script.'
      : 'Write title, category, advice, and targetMetric in concise English. Keep drillText in the selected typing mode script.';

    const prompt = [
      `Create 4 fresh typing-speed tips for: ${modeLabel}.`,
      `Stats: Avg WPM=${avgWpm || 'new'}, Accuracy=${avgAccuracy || 'new'}%, Weak keys=${weakKeys.join(', ') || 'none'}.`,
      `Seed: ${nonce}. Avoid titles: ${recentTipTitles.slice(0, 6).join(' | ') || 'none'}.`,
      langDirective,
      'Keep each advice strictly 1 to 2 short sentences and each drillText 4 to 6 words.',
    ].join('\n');

    const parsed = await runJsonInteraction({
      input: prompt,
      system_instruction:
        'You are a concise touch-typing coach for English, Bijoy 52, and Bangla Unicode. Return valid JSON only.',
      schema: {
        type: 'object',
        properties: {
          tips: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                category: { type: 'string' },
                advice: { type: 'string' },
                drillText: { type: 'string' },
                targetMetric: { type: 'string' },
              },
              required: ['title', 'category', 'advice', 'drillText', 'targetMetric'],
            },
          },
        },
        required: ['tips'],
      },
      timeoutMs: 30000,
      timeoutMessage: 'Tip generation timed out. Please retry.',
    });

    const tips = Array.isArray(parsed.tips) ? parsed.tips.slice(0, 4).map((t: Record<string, unknown>, idx: number) => ({
      id: `${nonce}-${idx}`,
      title: String(t.title || '').slice(0, 120),
      category: String(t.category || '').slice(0, 40),
      advice: String(t.advice || '').slice(0, 400),
      drillText: sanitizeText(String(t.drillText || '')).slice(0, 180),
      targetMetric: String(t.targetMetric || '').slice(0, 40),
    })) : [];

    if (tips.length === 0) {
      throw new Error('No coaching tips were returned.');
    }

    res.json({ tips, generatedAt: new Date().toISOString() });
  } catch (err) {
    console.error('Tip generation failed:', err);
    const message = err instanceof Error ? err.message : 'Failed to refresh speed tips.';
    res.status(502).json({ error: message });
  }
});

// Always return JSON for unmatched /api routes and API parsing errors
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (req.path.startsWith('/api')) {
    const status = typeof (err as { status?: unknown })?.status === 'number'
      ? (err as { status: number }).status
      : 400;
    const message = err instanceof Error ? err.message : 'Invalid API request.';
    res.status(status).json({ error: message });
    return;
  }
  next(err);
});

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`LipiType Studio server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
