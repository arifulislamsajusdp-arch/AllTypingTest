import { DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from './i18n.ts';
import { getThemeMeta } from './themes.ts';
import type { Difficulty, ThemeId, TypingMode, UiLang } from '../types.ts';

export interface ShareCardPayload {
  recipientName: string;
  mode: TypingMode;
  difficulty: Difficulty;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  streakDays?: number;
  examPassed?: boolean;
  themeId: ThemeId;
  uiLang: UiLang;
  dateMs?: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  data: ShareCardPayload,
): void {
  const W = 1200;
  const H = 630;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const theme = getThemeMeta(data.themeId);
  const bn = data.uiLang === 'bn';
  const fontBody = bn
    ? '"Hind Siliguri", "Plus Jakarta Sans", sans-serif'
    : '"Plus Jakarta Sans", "Hind Siliguri", sans-serif';
  const fontMono = '"JetBrains Mono", ui-monospace, monospace';

  // Background canvas
  ctx.fillStyle = theme.canvas;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative glow circle top-right (tasteful single atmospheric accent)
  const glow = ctx.createRadialGradient(W - 140, 110, 10, W - 140, 110, 420);
  glow.addColorStop(0, `${theme.accent}24`);
  glow.addColorStop(1, `${theme.accent}00`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Outer card surface
  drawRoundedRect(ctx, 48, 44, W - 96, H - 88, 28);
  ctx.fillStyle = theme.surface;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = theme.hairline;
  ctx.stroke();

  // Brand Keycap Mark (L + caret)
  drawRoundedRect(ctx, 96, 92, 52, 52, 12);
  ctx.fillStyle = theme.surfaceRaised;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = theme.accent;
  ctx.stroke();

  ctx.fillStyle = theme.ink;
  ctx.font = `700 30px ${fontBody}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('L', 117, 119);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(131, 106, 4, 24);

  // Brand wordmark
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.ink;
  ctx.font = `700 28px ${fontBody}`;
  ctx.fillText('LipiType Studio', 166, 112);

  ctx.fillStyle = theme.inkMuted;
  ctx.font = `400 18px ${fontBody}`;
  ctx.fillText(
    `${MODE_LABELS[data.mode][data.uiLang]} · ${DIFFICULTY_LABELS[data.difficulty][data.uiLang]} · ${
      bn ? `${toBnDigits(data.durationSec / 60)} মিনিট` : `${data.durationSec / 60} min`
    }`,
    166,
    138,
  );

  // Top-right exam pass or streak marker
  ctx.textAlign = 'right';
  if (data.examPassed) {
    ctx.fillStyle = theme.success;
    ctx.font = `700 20px ${fontBody}`;
    ctx.fillText(bn ? 'মক পরীক্ষায় উত্তীর্ণ' : 'MOCK EXAM PASSED', W - 96, 118);
  } else if (data.streakDays && data.streakDays > 0) {
    ctx.fillStyle = theme.accent;
    ctx.font = `600 20px ${fontBody}`;
    ctx.fillText(
      bn ? `${toBnDigits(data.streakDays)} দিনের স্ট্রিক` : `${data.streakDays}-Day Streak`,
      W - 96,
      118,
    );
  }

  // Divider line
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, 180);
  ctx.lineTo(W - 96, 180);
  ctx.stroke();

  // Recipient heading
  ctx.textAlign = 'left';
  ctx.fillStyle = theme.inkMuted;
  ctx.font = `500 20px ${fontBody}`;
  ctx.fillText(bn ? 'টাইপিং ফলাফল' : 'TYPING BENCHMARK', 96, 232);

  ctx.fillStyle = theme.ink;
  ctx.font = `700 44px ${fontBody}`;
  const displayName = (data.recipientName || (bn ? 'লিপিটাইপ শিক্ষার্থী' : 'LipiType Typist')).slice(0, 32);
  ctx.fillText(displayName, 96, 286);

  // Main Metrics Columns
  const metricsY = 415;
  const colPositions = [96, 400, 690, 930];

  // Net WPM (focal metric)
  ctx.fillStyle = theme.inkMuted;
  ctx.font = `500 20px ${fontBody}`;
  ctx.fillText(bn ? 'নিট গতি (WPM)' : 'NET SPEED', colPositions[0], metricsY - 64);
  ctx.fillStyle = theme.accent;
  ctx.font = `700 96px ${fontMono}`;
  ctx.fillText(bn ? toBnDigits(data.wpm) : String(data.wpm), colPositions[0], metricsY + 4);

  // Raw WPM
  ctx.fillStyle = theme.inkMuted;
  ctx.font = `500 20px ${fontBody}`;
  ctx.fillText(bn ? 'র গতি' : 'RAW WPM', colPositions[1], metricsY - 64);
  ctx.fillStyle = theme.ink;
  ctx.font = `600 68px ${fontMono}`;
  ctx.fillText(bn ? toBnDigits(data.rawWpm) : String(data.rawWpm), colPositions[1], metricsY + 8);

  // Accuracy
  ctx.fillStyle = theme.inkMuted;
  ctx.font = `500 20px ${fontBody}`;
  ctx.fillText(bn ? 'সঠিকতা' : 'ACCURACY', colPositions[2], metricsY - 64);
  ctx.fillStyle = theme.success;
  ctx.font = `600 68px ${fontMono}`;
  ctx.fillText(
    bn ? `${toBnDigits(data.accuracy)}%` : `${data.accuracy}%`,
    colPositions[2],
    metricsY + 8,
  );

  // Duration / Level
  ctx.fillStyle = theme.inkMuted;
  ctx.font = `500 20px ${fontBody}`;
  ctx.fillText(bn ? 'তারিখ' : 'DATE', colPositions[3], metricsY - 64);
  ctx.fillStyle = theme.ink;
  ctx.font = `600 28px ${fontBody}`;
  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(data.dateMs || Date.now()));
    } catch {
      return new Date(data.dateMs || Date.now()).toISOString().slice(0, 10);
    }
  })();
  ctx.fillText(formattedDate, colPositions[3], metricsY + 2);

  // Bottom bar
  ctx.strokeStyle = theme.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(96, 514);
  ctx.lineTo(W - 96, 514);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = theme.inkMuted;
  ctx.font = `500 19px ${fontBody}`;
  ctx.fillText(
    bn ? 'ইংরেজি · বিজয় ৫২ · বাংলা ইউনিকোড টাইপিং স্টুডিও' : 'English · Bijoy 52 · Bangla Unicode Typing Studio',
    96,
    548,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = theme.accent;
  ctx.font = `600 19px ${fontBody}`;
  ctx.fillText('LipiType Studio', W - 96, 548);
}

export async function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string): Promise<void> {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function copyCanvasPng(canvas: HTMLCanvasElement): Promise<boolean> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        resolve(true);
      } catch {
        resolve(false);
      }
    }, 'image/png');
  });
}
