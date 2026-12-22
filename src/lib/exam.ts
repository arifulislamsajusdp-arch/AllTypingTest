import type { ExamPreset, ExamPresetId, PassageData, TypingMode } from '../types.ts';

export const EXAM_PRESETS: ExamPreset[] = [
  {
    id: 'bcs',
    labelEn: 'BCS / Ministry',
    labelBn: 'বিসিএস / মন্ত্রণালয়',
    descEn: 'Bangla 20 WPM · English 25 WPM · 90% min accuracy',
    descBn: 'বাংলা ২০ WPM · ইংরেজি ২৫ WPM · ন্যূনতম ৯০% সঠিকতা',
    durationSec: 300,
    minWpm: { english: 25, bijoy52: 20, unicode: 20 },
    minAccuracy: 90,
    strictNoBackspaceDefault: false,
  },
  {
    id: 'bank',
    labelEn: 'Bank Officer',
    labelBn: 'ব্যাংক অফিসার',
    descEn: 'Bangla 25 WPM · English 35 WPM · 93% min accuracy',
    descBn: 'বাংলা ২৫ WPM · ইংরেজি ৩৫ WPM · ন্যূনতম ৯৩% সঠিকতা',
    durationSec: 300,
    minWpm: { english: 35, bijoy52: 25, unicode: 25 },
    minAccuracy: 93,
    strictNoBackspaceDefault: false,
  },
  {
    id: 'ntrca',
    labelEn: 'NTRCA / Computer Operator',
    labelBn: 'এনটিআরসিএ / কম্পিউটার অপারেটর',
    descEn: 'Bangla 22 WPM · English 28 WPM · 92% min accuracy',
    descBn: 'বাংলা ২২ WPM · ইংরেজি ২৮ WPM · ন্যূনতম ৯২% সঠিকতা',
    durationSec: 600,
    minWpm: { english: 28, bijoy52: 22, unicode: 22 },
    minAccuracy: 92,
    strictNoBackspaceDefault: false,
  },
];

export function getExamPreset(id: ExamPresetId): ExamPreset | null {
  if (id === 'none') return null;
  return EXAM_PRESETS.find((p) => p.id === id) || null;
}

export function evaluateExamPass(
  presetId: ExamPresetId,
  mode: TypingMode,
  netWpm: number,
  accuracy: number,
): { passed: boolean; requiredWpm: number; requiredAccuracy: number } | null {
  const preset = getExamPreset(presetId);
  if (!preset) return null;
  const requiredWpm = preset.minWpm[mode];
  const requiredAccuracy = preset.minAccuracy;
  return {
    passed: netWpm >= requiredWpm && accuracy >= requiredAccuracy,
    requiredWpm,
    requiredAccuracy,
  };
}

const EXAM_PASSAGES: Record<TypingMode, Array<{ title: string; text: string }>> = {
  english: [
    {
      title: 'Official Circular — Public Administration',
      text: 'All district offices are hereby requested to submit their quarterly digital service progress report before the end of the current month. Accurate record keeping, timely public correspondence, and transparent file processing remain essential priorities for every administrative desk. Please verify beneficiary names, serial numbers, and budget allocations carefully prior to dispatching the signed summary to the central secretariat.',
    },
    {
      title: 'Banking Compliance & Customer Service Brief',
      text: 'Financial institutions operate on public trust, accurate ledger maintenance, and prompt customer resolution. Branch officers must verify account identification records carefully before authorizing electronic transfers or issuing official statements. Clear written communication reduces operational risk, strengthens compliance reviews, and ensures citizens receive reliable banking services across both urban and rural branches.',
    },
    {
      title: 'National ICT & Digital Services Notice',
      text: 'Expanding reliable broadband connectivity to union digital centers enables citizens to access land records, scholarship applications, and vital registration services directly from their own communities. Operators should maintain organized document archives, follow standard data privacy rules, and assist applicants patiently with clear printed confirmation receipts.',
    },
  ],
  bijoy52: [
    {
      title: 'সরকারি দপ্তর — দাপ্তরিক পরিপত্র ও সেবা',
      text: 'সকল জেলা ও উপজেলা কার্যালয়কে নির্ধারিত সময়ের মধ্যে ডিজিটাল নাগরিক সেবার ত্রৈমাসিক প্রতিবেদন প্রেরণের জন্য অনুরোধ করা হচ্ছে। সঠিক তথ্য সংরক্ষণ, নির্ভুল বাংলা ও ইংরেজি পত্রলিখন এবং স্বচ্ছ নথি ব্যবস্থাপনা প্রতিটি দপ্তরের প্রধান দায়িত্ব। চূড়ান্ত প্রতিবেদন পাঠানোর পূর্বে নাম, তারিখ, স্মারক নম্বর ও হিসাবের অঙ্কগুলো মনোযোগ সহকারে যাচাই করতে হবে।',
    },
    {
      title: 'বাংলাদেশের অর্থনীতি ও ব্যাংকিং খাত',
      text: 'একটি দেশের টেকসই উন্নয়নে ব্যাংকিং খাত ও আর্থিক শৃঙ্খলার ভূমিকা অত্যন্ত গুরুত্বপূর্ণ। গ্রাহকদের দ্রুত সেবা প্রদান, নির্ভুল হিসাব সংরক্ষণ এবং আধুনিক প্রযুক্তি ব্যবহারের মাধ্যমে আর্থিক লেনদেন আরও নিরাপদ করা সম্ভব। গ্রামীণ ও শহুরে উভয় এলাকায় সহজ ব্যাংকিং সেবা পৌঁছে দিতে দক্ষ কর্মী ও স্বচ্ছ নীতিমালা অপরিহার্য।',
    },
  ],
  unicode: [
    {
      title: 'সরকারি দপ্তর — ডিজিটাল নাগরিক সেবা',
      text: 'সকল জেলা ও উপজেলা কার্যালয়কে নির্ধারিত সময়ের মধ্যে ডিজিটাল নাগরিক সেবার ত্রৈমাসিক প্রতিবেদন প্রেরণের জন্য অনুরোধ করা হচ্ছে। সঠিক তথ্য সংরক্ষণ, নির্ভুল বাংলা ও ইংরেজি পত্রলিখন এবং স্বচ্ছ নথি ব্যবস্থাপনা প্রতিটি দপ্তরের প্রধান দায়িত্ব। চূড়ান্ত প্রতিবেদন পাঠানোর পূর্বে নাম, তারিখ, স্মারক নম্বর ও হিসাবের অঙ্কগুলো মনোযোগ সহকারে যাচাই করতে হবে।',
    },
    {
      title: 'শিক্ষা, প্রযুক্তি ও মানবসম্পদ উন্নয়ন',
      text: 'দক্ষ মানবসম্পদ গঠনে মানসম্মত শিক্ষা ও তথ্যপ্রযুক্তি প্রশিক্ষণের কোনো বিকল্প নেই। তরুণ প্রজন্মকে নিয়মিত অনুশীলন, বাংলা ও ইংরেজি টাইপিং দক্ষতা এবং পেশাগত নৈতিকতায় গড়ে তুললে তারা সরকারি ও বেসরকারি উভয় ক্ষেত্রেই সাফল্যের সাথে অবদান রাখতে পারবে। সময়ানুবর্তিতা ও নির্ভুল কাজের অভ্যাস প্রতিটি পরীক্ষায় ভালো ফলাফলের ভিত্তি তৈরি করে।',
    },
  ],
};

export function pickExamPassage(mode: TypingMode, durationSec: number): PassageData {
  const pool = EXAM_PASSAGES[mode];
  const base = pool[Math.floor(Math.random() * pool.length)];
  let text = base.text;
  const targetWords = durationSec >= 600 ? 340 : 190;
  let idx = 0;
  while (text.split(/\s+/).length < targetWords) {
    idx = (idx + 1) % pool.length;
    text = `${text} ${pool[idx].text}`;
  }
  const trimmed = text.trim();
  const wordCount = trimmed.split(/\s+/).length;
  return {
    title: base.title,
    text: trimmed,
    topicTag: `exam-${mode}`,
    wordCount,
    passageHash: `exam-${mode}-${durationSec}-${base.title.slice(0, 12)}`,
    mode,
    difficulty: 'medium',
    durationSec,
  };
}
