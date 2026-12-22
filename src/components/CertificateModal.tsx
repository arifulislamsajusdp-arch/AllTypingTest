import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import QRCode from 'qrcode';
import { saveCertificateRecord } from '../lib/firebase.ts';
import { DIFFICULTY_LABELS, MODE_LABELS, toBnDigits } from '../lib/i18n.ts';
import type { Difficulty, TypingMode, UiLang } from '../types.ts';

export interface CertificatePayload {
  recipientName: string;
  mode: TypingMode;
  difficulty: Difficulty;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  accuracy: number;
  correctChars?: number;
  errorChars?: number;
  issuedAtMs: number;
  certificateId?: string;
  isExamPass?: boolean;
}

interface CertificateModalProps {
  data: CertificatePayload;
  defaultLang: UiLang;
  currentUid?: string | null;
  onClose: () => void;
}

function buildCertId(data: CertificatePayload): string {
  if (data.certificateId) return data.certificateId;
  const year = new Date(data.issuedAtMs).getFullYear();
  const seed = `${data.mode}-${data.wpm}-${data.accuracy}-${data.durationSec}-${Math.floor(data.issuedAtMs / 1000)}`;
  let hash = 5381;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 33) ^ seed.charCodeAt(i);
  }
  const code = (hash >>> 0).toString(36).toUpperCase().slice(0, 6).padStart(6, '0');
  return `LTS-${year}-${code}`;
}

function getPerformanceTier(wpm: number, accuracy: number, lang: UiLang): string {
  const bn = lang === 'bn';
  if (wpm >= 55 && accuracy >= 96) {
    return bn ? 'অসাধারণ দক্ষতা (Distinction)' : 'Awarded with Distinction';
  }
  if (wpm >= 35 && accuracy >= 92) {
    return bn ? 'উৎকৃষ্ট দক্ষতা (Merit)' : 'Awarded with Merit';
  }
  return bn ? 'দক্ষতা অর্জন (Proficiency)' : 'Certified Proficiency';
}

const CornerFlourish: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 80 80"
    fill="none"
    aria-hidden="true"
    className={`w-14 h-14 text-[#B45309] pointer-events-none select-none ${className}`}
  >
    <path d="M4 4 H46" stroke="currentColor" strokeWidth="1.75" />
    <path d="M4 4 V46" stroke="currentColor" strokeWidth="1.75" />
    <path d="M10 10 H36" stroke="currentColor" strokeWidth="1" opacity="0.7" />
    <path d="M10 10 V36" stroke="currentColor" strokeWidth="1" opacity="0.7" />
    <path
      d="M14 14 C24 14 26 24 38 22 M14 14 C14 24 24 26 22 38"
      stroke="currentColor"
      strokeWidth="1.1"
      opacity="0.75"
    />
    <circle cx="14" cy="14" r="2.6" fill="currentColor" />
    <circle cx="48" cy="4" r="1.7" fill="currentColor" opacity="0.8" />
    <circle cx="4" cy="48" r="1.7" fill="currentColor" opacity="0.8" />
  </svg>
);

const GoldSealEmblem: React.FC<{ lang: UiLang }> = ({ lang }) => (
  <div className="relative flex flex-col items-center select-none" aria-hidden="true">
    <svg viewBox="0 0 120 128" className="w-24 h-26">
      <defs>
        <radialGradient id="certGoldGrad" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="38%" stopColor="#F59E0B" />
          <stop offset="78%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#78350F" />
        </radialGradient>
        <linearGradient id="certRibbonGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1E293B" />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
      </defs>
      {/* Ribbon tails */}
      <path d="M40 84 L32 124 L46 114 L54 124 L56 84 Z" fill="url(#certRibbonGrad)" />
      <path d="M64 84 L66 124 L74 114 L88 124 L80 84 Z" fill="url(#certRibbonGrad)" />
      {/* Scalloped gold rosette */}
      <circle cx="60" cy="52" r="40" fill="url(#certGoldGrad)" />
      <circle cx="60" cy="52" r="35" fill="none" stroke="#FFFBEB" strokeWidth="1" strokeDasharray="3 2.5" opacity="0.9" />
      <circle cx="60" cy="52" r="29" fill="#0F172A" />
      <circle cx="60" cy="52" r="26" fill="none" stroke="#F59E0B" strokeWidth="1.2" />
      {/* Inner laurel star mark */}
      <path
        d="M60 35 L63.5 44 L73 44 L65.5 49.5 L68.5 58.5 L60 53 L51.5 58.5 L54.5 49.5 L47 44 L56.5 44 Z"
        fill="#FBBF24"
      />
      <text
        x="60"
        y="71"
        textAnchor="middle"
        fill="#FEF3C7"
        fontSize="7.2"
        fontWeight="700"
        letterSpacing="1.3"
        fontFamily="Plus Jakarta Sans, sans-serif"
      >
        {lang === 'bn' ? 'সত্যায়িত' : 'VERIFIED'}
      </text>
    </svg>
  </div>
);

export const CertificateModal: React.FC<CertificateModalProps> = ({
  data,
  defaultLang,
  currentUid,
  onClose,
}) => {
  const [certLang, setCertLang] = useState<UiLang>(defaultLang);
  const [recipientName, setRecipientName] = useState(
    data.recipientName.trim() || (defaultLang === 'bn' ? 'শিক্ষার্থীর নাম' : 'Valued Typist'),
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [verifiedPublished, setVerifiedPublished] = useState(false);

  const bn = certLang === 'bn';
  const certId = useMemo(() => buildCertId(data), [data]);
  const tierLabel = useMemo(
    () =>
      data.isExamPass
        ? bn ? 'সরকারি চাকরি মক পরীক্ষায় উত্তীর্ণ' : 'Mock Exam Qualified'
        : getPerformanceTier(data.wpm, data.accuracy, certLang),
    [data.wpm, data.accuracy, data.isExamPass, certLang, bn],
  );

  // Build QR verification URL client-side
  useEffect(() => {
    const base =
      typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : 'https://lipitype.studio/';
    const verifyUrl = `${base}?verify=${encodeURIComponent(certId)}`;
    QRCode.toDataURL(verifyUrl, {
      width: 120,
      margin: 1,
      color: { dark: '#0F172A', light: '#FFFDF7' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [certId]);

  // Publish immutable non-PII verification record once for signed-in users
  useEffect(() => {
    if (!currentUid) return;
    let active = true;
    saveCertificateRecord(currentUid, {
      certId,
      recipientName: data.recipientName.trim() || 'LipiType Typist',
      mode: data.mode,
      difficulty: data.difficulty,
      durationSec: data.durationSec,
      wpm: data.wpm,
      rawWpm: data.rawWpm,
      accuracy: data.accuracy,
      tier: getPerformanceTier(data.wpm, data.accuracy, 'en'),
      isExamPass: Boolean(data.isExamPass),
    }).then(() => {
      if (active) setVerifiedPublished(true);
    });
    return () => {
      active = false;
    };
  }, [currentUid, certId, data]);

  const formattedDate = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(data.issuedAtMs));
    } catch {
      return new Date(data.issuedAtMs).toISOString().slice(0, 10);
    }
  }, [data.issuedAtMs, bn]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#05080F]/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-6 flex flex-col items-center certificate-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={bn ? 'টাইপিং সনদপত্র' : 'Typing Certificate'}
    >
      {/* Interactive Toolbar — hidden when printing */}
      <div className="no-print w-full max-w-[980px] bg-[#121826] border border-[#1F2A3E] rounded-xl p-3.5 mb-5 flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <label htmlFor="cert-recipient-name" className="text-xs text-[#94A3B8] whitespace-nowrap">
            {bn ? 'সনদে নাম:' : 'Recipient Name:'}
          </label>
          <input
            id="cert-recipient-name"
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            maxLength={60}
            placeholder={bn ? 'আপনার পূর্ণ নাম লিখুন' : 'Enter your full name'}
            className="flex-1 min-w-[180px] max-w-[300px] bg-[#0B0F17] border border-[#2E3D58] focus:border-[#F59E0B] rounded-lg px-3 py-1.5 text-sm text-[#E2E8F0] outline-none"
          />

          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-[#1F2A3E]">
            <button
              type="button"
              onClick={() => setCertLang('bn')}
              className={[
                'px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap',
                certLang === 'bn' ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
              ].join(' ')}
            >
              বাংলা
            </button>
            <button
              type="button"
              onClick={() => setCertLang('en')}
              className={[
                'px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap',
                certLang === 'en' ? 'bg-[#1D2840] text-[#FDE68A]' : 'text-[#94A3B8] hover:text-[#E2E8F0]',
              ].join(' ')}
            >
              EN
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {verifiedPublished && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs text-emerald-400 mr-1 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {bn ? 'QR যাচাইযোগ্য' : 'QR Verified'}
            </span>
          )}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F59E0B] text-[#0B0F17] hover:bg-[#FBBF24] text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            {bn ? 'প্রিন্ট / PDF সেভ' : 'Print / Save PDF'}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={bn ? 'বন্ধ করুন' : 'Close certificate'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-[#2E3D58] text-[#CBD5E1] hover:bg-[#172033] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Printable Landscape Diploma Sheet */}
      <div className="w-full max-w-[980px] overflow-x-auto pb-4 certificate-print-wrapper">
        <article
          id="printable-certificate"
          className={[
            'relative mx-auto w-full min-w-[720px] aspect-[1.414/1] bg-[#FFFDF7] text-[#0F172A] shadow-2xl overflow-hidden print:shadow-none',
            bn ? 'font-bangla' : '',
          ].join(' ')}
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 42%, #FFFFFF 0%, #FFFDF7 58%, #F6EFE0 100%)',
          }}
        >
          {/* Outer Navy Frame */}
          <div className="absolute inset-3 sm:inset-4 border-[3px] border-[#0F172A] pointer-events-none" />
          {/* Inner Antique Gold Double Border */}
          <div className="absolute inset-[18px] sm:inset-[24px] border-[1.5px] border-[#B45309] pointer-events-none" />
          <div className="absolute inset-[23px] sm:inset-[29px] border border-[#D97706]/45 pointer-events-none" />

          {/* Corner Flourishes */}
          <CornerFlourish className="absolute top-[19px] left-[19px] sm:top-[25px] sm:left-[25px]" />
          <CornerFlourish className="absolute top-[19px] right-[19px] sm:top-[25px] sm:right-[25px] rotate-90" />
          <CornerFlourish className="absolute bottom-[19px] right-[19px] sm:bottom-[25px] sm:right-[25px] rotate-180" />
          <CornerFlourish className="absolute bottom-[19px] left-[19px] sm:bottom-[25px] sm:left-[25px] -rotate-90" />

          {/* Main Certificate Content */}
          <div className="relative z-10 h-full px-12 sm:px-16 py-10 sm:py-12 flex flex-col justify-between text-center">
            {/* Top Crest & Brand Header */}
            <header className="space-y-2">
              <div className="inline-flex items-center gap-3 text-[11px] font-semibold tracking-[0.22em] text-[#92400E]">
                <span className="w-8 h-[1px] bg-[#B45309]/70" />
                <span>LIPI TYPE STUDIO</span>
                <span className="w-8 h-[1px] bg-[#B45309]/70" />
              </div>

              <h1
                className={[
                  'font-semibold tracking-tight text-[#0F172A]',
                  bn
                    ? 'text-3xl sm:text-4xl font-bangla pt-1'
                    : 'text-4xl sm:text-[46px] font-cert-serif leading-tight',
                ].join(' ')}
              >
                {bn ? 'কৃতিত্বের সনদপত্র' : 'Certificate of Achievement'}
              </h1>

              <p className="text-xs sm:text-[13px] text-[#475569] tracking-wide">
                {bn
                  ? 'বাংলা ও ইংরেজি দক্ষতা মূল্যায়ন · আনুষ্ঠানিক টাইপিং সনদ'
                  : 'Official Multilingual Typing Proficiency Recognition'}
              </p>
            </header>

            {/* Recipient Callout */}
            <section className="space-y-3 my-auto py-3">
              <p className="text-xs sm:text-sm text-[#475569]">
                {bn ? 'এই মর্মে প্রত্যয়ন করা যাচ্ছে যে,' : 'This certificate is proudly presented to'}
              </p>

              <div className="inline-block px-8 pb-2 border-b-[1.5px] border-[#B45309] min-w-[56%]">
                <p
                  className={[
                    'font-semibold text-[#0F172A] break-words',
                    bn
                      ? 'text-3xl sm:text-4xl font-bangla'
                      : 'text-4xl sm:text-[44px] font-cert-serif italic leading-tight',
                  ].join(' ')}
                >
                  {recipientName.trim() || (bn ? 'শিক্ষার্থীর নাম' : 'Valued Typist')}
                </p>
              </div>

              <p className="text-xs sm:text-[14px] text-[#334155] max-w-[600px] mx-auto leading-relaxed pt-1">
                {bn
                  ? `সফলভাবে ${MODE_LABELS[data.mode].bn} টাইপিং টেস্ট (${DIFFICULTY_LABELS[data.difficulty].bn} লেভেল, ${toBnDigits(data.durationSec / 60)} মিনিট) সম্পন্ন করে নিচের উল্লেখযোগ্য ফলাফল অর্জন করেছেন।`
                  : `has successfully completed the ${MODE_LABELS[data.mode].en} typing speed assessment (${DIFFICULTY_LABELS[data.difficulty].en} level, ${data.durationSec / 60} min) with outstanding focus and accuracy.`}
              </p>

              {/* Quantitative Metrics Strip */}
              <div className="pt-3 max-w-[680px] mx-auto grid grid-cols-4 border-y border-[#E2D5BE] py-3.5 gap-2">
                <div>
                  <div className="text-[11px] text-[#64748B] mb-0.5">
                    {bn ? 'নিট গতি (WPM)' : 'Net Speed'}
                  </div>
                  <div className="text-2xl sm:text-[28px] font-bold font-mono tabular-nums text-[#B45309] leading-none">
                    {bn ? toBnDigits(data.wpm) : data.wpm}
                    <span className="text-xs font-medium text-[#64748B] ml-1">WPM</span>
                  </div>
                </div>

                <div className="border-l border-[#E2D5BE]">
                  <div className="text-[11px] text-[#64748B] mb-0.5">
                    {bn ? 'র গতি' : 'Raw Speed'}
                  </div>
                  <div className="text-2xl sm:text-[28px] font-semibold font-mono tabular-nums text-[#0F172A] leading-none">
                    {bn ? toBnDigits(data.rawWpm) : data.rawWpm}
                  </div>
                </div>

                <div className="border-l border-[#E2D5BE]">
                  <div className="text-[11px] text-[#64748B] mb-0.5">
                    {bn ? 'সঠিকতা' : 'Accuracy'}
                  </div>
                  <div className="text-2xl sm:text-[28px] font-semibold font-mono tabular-nums text-[#047857] leading-none">
                    {bn ? `${toBnDigits(data.accuracy)}%` : `${data.accuracy}%`}
                  </div>
                </div>

                <div className="border-l border-[#E2D5BE]">
                  <div className="text-[11px] text-[#64748B] mb-0.5">
                    {bn ? 'সময় ও লেভেল' : 'Duration'}
                  </div>
                  <div className="text-sm sm:text-base font-semibold text-[#0F172A] leading-tight pt-1">
                    {bn
                      ? `${toBnDigits(data.durationSec / 60)} মি. · ${DIFFICULTY_LABELS[data.difficulty].bn}`
                      : `${data.durationSec / 60} min · ${DIFFICULTY_LABELS[data.difficulty].en}`}
                  </div>
                </div>
              </div>

              <p className="text-xs font-semibold text-[#92400E] tracking-wide pt-0.5">
                {tierLabel}
              </p>
            </section>

            {/* Bottom Signature, Gold Seal, QR Code & Metadata */}
            <footer className="grid grid-cols-[1fr_auto_1fr] items-end gap-4 pt-1">
              <div className="flex items-end justify-start gap-3">
                {qrDataUrl && (
                  <div className="shrink-0 text-center">
                    <img
                      src={qrDataUrl}
                      alt={bn ? 'সনদ যাচাই QR কোড' : 'Certificate verification QR code'}
                      className="w-16 h-16 rounded border border-[#E2D5BE] bg-[#FFFDF7] p-0.5"
                    />
                    <span className="block text-[8px] tracking-wide text-[#64748B] mt-0.5">
                      {bn ? 'যাচাই করতে স্ক্যান করুন' : 'Scan to verify'}
                    </span>
                  </div>
                )}
                <div className="text-left space-y-1">
                  <p className="font-cert-serif italic text-xl text-[#0F172A] leading-none">
                    {formattedDate}
                  </p>
                  <div className="w-36 h-[1px] bg-[#64748B]/70" />
                  <p className="text-[11px] font-medium text-[#475569]">
                    {bn ? 'প্রদানের তারিখ' : 'Date of Issue'}
                  </p>
                  <p className="text-[10px] font-mono text-[#64748B] tabular-nums">
                    {bn ? 'সনদ নং: ' : 'ID: '}
                    {certId}
                  </p>
                </div>
              </div>

              <GoldSealEmblem lang={certLang} />

              <div className="text-center space-y-1 justify-self-end">
                <p className="font-cert-serif italic text-2xl text-[#0F172A] leading-none">
                  LipiType Studio
                </p>
                <div className="w-40 h-[1px] bg-[#64748B]/70 mx-auto" />
                <p className="text-[11px] font-medium text-[#475569]">
                  {bn ? 'মূল্যায়ন বোর্ড · LipiType Studio' : 'Assessment Director'}
                </p>
                <p className="text-[10px] text-[#64748B]">
                  {bn ? MODE_LABELS[data.mode].bn : MODE_LABELS[data.mode].en}
                  {typeof data.correctChars === 'number' && typeof data.errorChars === 'number'
                    ? bn
                      ? ` · সঠিক ${toBnDigits(data.correctChars)} / ভুল ${toBnDigits(data.errorChars)}`
                      : ` · ${data.correctChars} ok / ${data.errorChars} err`
                    : ''}
                </p>
              </div>
            </footer>
          </div>
        </article>
      </div>
    </div>
  );
};
