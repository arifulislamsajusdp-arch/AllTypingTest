import { normalizeBanglaForCompare } from './bijoyMapper.ts';

export interface TypingMetrics {
  correctChars: number;
  errorChars: number;
  totalChars: number;
  accuracy: number;
  rawWpm: number;
  netWpm: number;
}

export function splitGraphemes(text: string): string[] {
  return Array.from(normalizeBanglaForCompare(text));
}

export function computeMetrics(
  targetText: string,
  typedText: string,
  elapsedSec: number,
  errorMap?: Map<string, number>,
): TypingMetrics {
  const target = splitGraphemes(targetText);
  const typed = splitGraphemes(typedText);

  let correctChars = 0;
  let errorChars = 0;

  for (let i = 0; i < typed.length; i++) {
    const tChar = target[i];
    const uChar = typed[i];
    if (tChar !== undefined && uChar === tChar) {
      correctChars += 1;
    } else {
      errorChars += 1;
      if (errorMap && tChar && tChar.trim()) {
        errorMap.set(tChar, (errorMap.get(tChar) || 0) + 1);
      }
    }
  }

  const totalChars = typed.length;
  const minutes = Math.max(elapsedSec, 1) / 60;
  const rawWpm = Math.round(totalChars / 5 / minutes);
  const netWpm = Math.max(0, Math.round(correctChars / 5 / minutes));
  const accuracy = totalChars === 0 ? 100 : Math.round((correctChars / totalChars) * 1000) / 10;

  return {
    correctChars,
    errorChars,
    totalChars,
    accuracy,
    rawWpm: Math.min(350, rawWpm),
    netWpm: Math.min(300, netWpm),
  };
}

export function topWeakKeys(errorCounts: Record<string, number>, max = 6): string[] {
  return Object.entries(errorCounts)
    .filter(([k, count]) => k.trim().length > 0 && count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([k]) => k);
}

export function downsampleSeries(series: number[], maxPoints = 40): number[] {
  if (series.length <= maxPoints) return series;
  const step = series.length / maxPoints;
  const out: number[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.min(series.length - 1, Math.floor(i * step));
    out.push(series[idx]);
  }
  return out;
}
