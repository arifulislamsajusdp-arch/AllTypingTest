import type { UiLang } from '../types.ts';

export interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
}

function getFallbackHttpError(status: number, uiLang: UiLang): string {
  const bn = uiLang === 'bn';
  if (status === 404) {
    return bn
      ? 'সার্ভারের এই সেবাটি এখন পাওয়া যাচ্ছে না। পেজটি রিফ্রেশ করুন অথবা একটু পরে চেষ্টা করুন।'
      : 'This server endpoint could not be found (404). Please refresh or try again shortly.';
  }
  if (status === 502 || status === 503 || status === 504) {
    return bn
      ? 'সার্ভার থেকে উত্তর আসতে দেরি হচ্ছে। অনুগ্রহ করে আবার চেষ্টা করুন।'
      : 'The server took too long to respond or is temporarily unavailable. Please retry.';
  }
  return bn
    ? `সার্ভার থেকে সঠিক তথ্য পাওয়া যায়নি (${status})। অনুগ্রহ করে আবার চেষ্টা করুন।`
    : `Unexpected server response (${status}). Please try again.`;
}

export async function postJson<T>(
  url: string,
  payload: unknown,
  options: { signal?: AbortSignal; uiLang?: UiLang; fallbackError?: string } = {},
): Promise<SafeJsonResult<T>> {
  const uiLang: UiLang = options.uiLang ?? 'en';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    signal: options.signal,
    body: JSON.stringify(payload),
  });

  const rawText = await res.text();
  let parsed: unknown = null;

  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return {
        ok: false,
        status: res.status,
        data: null,
        error: getFallbackHttpError(res.status, uiLang),
      };
    }
  }

  if (!res.ok) {
    const serverMessage =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : null;
    return {
      ok: false,
      status: res.status,
      data: null,
      error: serverMessage || options.fallbackError || getFallbackHttpError(res.status, uiLang),
    };
  }

  if (parsed === null || typeof parsed !== 'object') {
    return {
      ok: false,
      status: res.status,
      data: null,
      error: options.fallbackError || getFallbackHttpError(res.status, uiLang),
    };
  }

  return {
    ok: true,
    status: res.status,
    data: parsed as T,
    error: null,
  };
}
